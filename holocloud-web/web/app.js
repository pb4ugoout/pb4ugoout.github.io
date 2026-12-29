// Holocloud web UI. Talks to the controller's JSON API (controller/webui.py) and runs a
// live preview of the selected visual with the same shaders the Pi uses (holo-engine.js).
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
  let config = null;     // last /api/config
  let engine = null;     // live preview
  let loadedVisual = null;

  // ---------- token (kept per browser; the page works without storage too) ----------
  let token = '';
  try { token = localStorage.getItem('holocloud-token') || ''; } catch (e) { /* private mode */ }
  function saveToken(t) {
    token = t || '';
    try { t ? localStorage.setItem('holocloud-token', t) : localStorage.removeItem('holocloud-token'); } catch (e) { /* ignore */ }
  }

  // ---------- helpers ----------
  let toastTimer;
  function toast(msg, bad) {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast' + (bad ? ' bad' : ''); }, bad ? 4000 : 1600);
  }

  async function api(path, body) {
    const opts = { headers: { 'X-Holocloud-Token': token } };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const r = await fetch(path, opts);
    let data = {};
    try { data = await r.json(); } catch (e) { /* empty */ }
    if (!r.ok) { const err = new Error(data.error || r.statusText); err.status = r.status; throw err; }
    return data;
  }

  // Sends a change; asks for the password first if needed, then retries once.
  async function change(body) {
    try {
      config = await api('/api/state', body);
      updateAuthButton();
      toast('Saved');
      return true;
    } catch (e) {
      if (e.status === 401 && await askLogin()) return change(body);
      toast(e.message || 'Could not save', true);
      return false;
    }
  }

  const timers = {};
  function debounce(key, fn, ms = 350) {
    if (timers[key]) clearTimeout(timers[key].t);
    timers[key] = { fn, t: setTimeout(() => { delete timers[key]; fn(); }, ms) };
  }
  // Sends any changes still waiting in debounce() now, so the Pi has them all.
  async function flushPending() {
    const waiting = Object.entries(timers);
    for (const [key, { t }] of waiting) { clearTimeout(t); delete timers[key]; }
    for (const [, { fn }] of waiting) await fn();
  }

  const pct = (v) => Math.round(v * 100) + '%';

  // ---------- login ----------
  function askLogin() {
    return new Promise((resolve) => {
      const dlg = $('login');
      $('pw').value = '';
      $('login-err').textContent = '';
      const done = (ok) => {
        $('login-form').onsubmit = null; $('login-cancel').onclick = null; dlg.onclose = null;
        if (dlg.open) dlg.close();
        resolve(ok);
      };
      $('login-form').onsubmit = async (ev) => {
        ev.preventDefault();
        try {
          const r = await api('/api/login', { password: $('pw').value });
          saveToken(r.token);
          config.signed_in = true;
          updateAuthButton();
          done(true);
        } catch (e) {
          $('login-err').textContent = e.message || 'Could not sign in';
        }
      };
      $('login-cancel').onclick = () => done(false);
      dlg.onclose = () => done(false);
      dlg.showModal();
      $('pw').focus();
    });
  }

  function updateAuthButton() {
    const btn = $('auth-btn');
    if (!config.auth_required) { btn.textContent = 'No password set'; btn.disabled = true; return; }
    btn.disabled = false;
    btn.textContent = config.signed_in ? 'Sign out' : 'Sign in';
  }

  $('auth-btn').addEventListener('click', async () => {
    if (config.signed_in) {
      try { await api('/api/logout', {}); } catch (e) { /* ignore */ }
      saveToken('');
      config.signed_in = false;
      updateAuthButton();
      toast('Signed out');
    } else {
      await askLogin();
    }
  });

  // ---------- display mode and status ----------
  document.querySelectorAll('.segmented button[data-mode]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (await change({ mode: b.dataset.mode })) renderMode();
    });
  });

  function renderMode() {
    document.querySelectorAll('.segmented button[data-mode]').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.mode === config.state.mode));
    });
  }

  async function pollStatus() {
    try {
      const s = await api('/api/status');
      const pill = $('pill');
      pill.textContent = s.showing ? 'Showing' : 'Sleeping';
      pill.className = 'pill ' + (s.showing ? 'on' : 'off');
      $('clock').textContent = s.time.slice(11, 16);
      $('host').textContent = s.hostname;
      $('sync').textContent = s.time_synced === true ? 'Clock synced over the internet'
        : s.time_synced === false ? 'Clock not synced yet' : '';
      let why = s.mode === 'on' ? 'Always on' : s.mode === 'off' ? 'Turned off' : (s.in_schedule ? 'Within schedule' : 'Outside schedule');
      if (!s.renderer_running) why = 'Renderer starting…';
      $('f-status').textContent = why;
      $('f-lux').textContent = s.light_sensor ? (s.lux == null ? '…' : `${s.lux} lux`) : 'No sensor';
      $('f-bright').textContent = s.brightness == null ? '–' : pct(s.brightness);
      $('f-backlight').textContent = s.showing ? 'On' : (s.backlight === 'none' ? 'Not switched' : 'Off');
      $('light-intro').textContent = s.light_sensor
        ? 'The light sensor dims the visual in a dark room and brightens it in a bright one.'
        : 'No light sensor found, so the fixed brightness below is used.';
      $('light-auto').hidden = !s.light_sensor;
    } catch (e) {
      $('pill').textContent = 'Offline';
      $('pill').className = 'pill err';
    }
  }

  // ---------- visual ----------
  function currentVisual() {
    return config.visuals.find((v) => v.id === config.state.visual) || config.visuals[0];
  }

  function valueOf(v, name, fallback) {
    const saved = (config.state.visuals[v.id] || {})[name];
    return saved !== undefined ? saved : fallback;
  }

  function renderVisualPicker() {
    const sel = $('visual-select');
    sel.innerHTML = '';
    for (const v of config.visuals) {
      const o = document.createElement('option');
      o.value = v.id; o.textContent = v.name;
      sel.appendChild(o);
    }
    sel.value = currentVisual().id;
  }

  $('visual-select').addEventListener('change', async (ev) => {
    const id = ev.target.value;
    if (await change({ visual: id })) await showVisual();
    else ev.target.value = config.state.visual;
  });

  $('reset-visual').addEventListener('click', async () => {
    const v = currentVisual();
    if (!okToLeave()) return;
    await flushPending();
    if (await change({ reset_visual: v.id })) await showVisual(true);
  });

  // ---------- saved looks and "changed" marks ----------
  // curVals holds every control's value for the visual on show, defaults filled in.
  let curVals = {}, defVals = {};

  const sameVal = (a, b) => typeof a === 'string' || typeof b === 'string'
    ? String(a).toLowerCase() === String(b).toLowerCase() : Math.abs(a - b) < 1e-6;
  const sameLook = (vals) => Object.keys(defVals).every((k) => sameVal(curVals[k], k in vals ? vals[k] : defVals[k]));
  const looksOf = (v) => (config.state.looks || {})[v.id] || {};

  // True when it's fine to replace the current settings: they're the defaults or a saved look,
  // or the person says go ahead.
  function okToLeave() {
    const v = currentVisual();
    if (sameLook({}) || Object.values(looksOf(v)).some(sameLook)) return true;
    return confirm('Your current settings aren\'t saved as a look, so they\'ll be lost. Continue?\n\n' +
                   '(Cancel, then "Save look…" to keep them.)');
  }

  function renderLooks() {
    const v = currentVisual();
    const box = $('looks-list');
    box.innerHTML = '';
    for (const [name, vals] of Object.entries(looksOf(v))) {
      const chip = document.createElement('span');
      chip.className = 'look';
      chip.innerHTML = '<button type="button" class="look-load"></button><button type="button" class="look-del">×</button>';
      const load = chip.querySelector('.look-load'), del = chip.querySelector('.look-del');
      load.textContent = name;
      load.setAttribute('aria-pressed', String(sameLook(vals)));
      load.title = 'Switch to this look';
      del.setAttribute('aria-label', 'Delete look ' + name);
      del.title = 'Delete';
      load.addEventListener('click', async () => {
        if (sameLook(vals) || !okToLeave()) return;
        await flushPending();
        if (await change({ load_look: { visual: v.id, name } })) await showVisual(true);
      });
      del.addEventListener('click', async () => {
        if (!confirm(`Delete the look "${name}"?`)) return;
        if (await change({ delete_look: { visual: v.id, name } })) renderLooks();
      });
      box.appendChild(chip);
    }
    const n = Object.keys(defVals).filter((k) => !sameVal(curVals[k], defVals[k])).length;
    $('changed-note').innerHTML = n ? '<span class="dot" aria-hidden="true"></span>' : '';
    $('changed-note').append(n ? `${n} changed from default` : '');
    $('reset-visual').disabled = !n;
  }

  $('save-look').addEventListener('click', async () => {
    const v = currentVisual();
    const looks = looksOf(v);
    const match = Object.keys(looks).find((k) => sameLook(looks[k]));
    const name = (prompt('Name this look:', match || `Look ${Object.keys(looks).length + 1}`) || '').trim();
    if (!name) return;
    if (looks[name] && name !== match && !confirm(`Replace the saved look "${name}"?`)) return;
    await flushPending();
    if (await change({ save_look: { visual: v.id, name } })) renderLooks();
  });

  // A short line under a control saying what it does (from visual.txt), if there is one.
  function addHelp(row, help) {
    if (!help) return row;
    const p = document.createElement('p');
    p.className = 'help';
    p.textContent = help;
    row.insertBefore(p, row.querySelector('.hsv'));   // above a colour's sliders, else at the end
    return row;
  }

  function sliderRow(id, label, min, max, step, value, fmt, onInput) {
    const row = document.createElement('div');
    row.className = 'slider';
    row.innerHTML = `<label for="${id}"></label><input type="range" id="${id}"><output for="${id}"></output>`;
    row.querySelector('label').textContent = label;
    const input = row.querySelector('input');
    Object.assign(input, { min, max, step, value });
    const out = row.querySelector('output');
    out.textContent = fmt(+value);
    input.addEventListener('input', () => { out.textContent = fmt(+input.value); onInput(+input.value); });
    row.setValue = (x) => { input.value = x; out.textContent = fmt(+x); };   // without sending it
    return row;
  }

  // A dropdown: options are shown by name and sent as their index.
  function choiceRow(id, label, options, value, onInput) {
    const row = document.createElement('div');
    row.className = 'slider choice';
    row.innerHTML = `<label for="${id}"></label><select id="${id}"></select>`;
    row.querySelector('label').textContent = label;
    const select = row.querySelector('select');
    options.forEach((name, i) => select.add(new Option(name, String(i))));
    select.value = String(value);
    select.addEventListener('change', () => onInput(+select.value));
    row.setValue = (x) => { select.value = String(x); };   // without sending it
    return row;
  }

  // ---------- colours: hue / saturation / brightness (HSV) <-> #rrggbb ----------
  function hexToHsv(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let h = 0;
    if (d) h = max === r ? (g - b) / d % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s: max ? d / max * 100 : 0, v: max * 100 };
  }
  function hsvToHex(h, s, v) {
    s /= 100; v /= 100;
    const f = (k) => {
      const x = (k + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(x, 4 - x, 1))));
    };
    return '#' + [f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, '0')).join('');
  }
  // "#abc", "abc", "#aabbcc" or "aabbcc" -> "#aabbcc", anything else -> null.
  function parseHex(text) {
    let t = text.trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(t)) t = t.replace(/./g, '$&$&');
    return /^[0-9a-f]{6}$/.test(t) ? '#' + t : null;
  }

  // A colour control: a swatch that opens hue, saturation and brightness sliders, and a hex field
  // that can be typed into. All of them stay in step. The hue and saturation are kept here rather
  // than re-read from the hex, so they don't jump when a colour passes through grey or black.
  function colorRow(id, label, value, onInput) {
    const row = document.createElement('div');
    row.className = 'color-row';
    row.innerHTML =
      `<label for="${id}"></label>` +
      `<button type="button" class="swatch" aria-expanded="false" aria-controls="${id}-hsv"></button>` +
      `<input type="text" id="${id}" class="hex" spellcheck="false" autocomplete="off" maxlength="7">` +
      `<div class="hsv" id="${id}-hsv" hidden>` +
      ['h', 's', 'v'].map((k) => `<div class="hsv-row"><span></span><input type="range" class="hsv-${k}"><output></output></div>`).join('') +
      `</div>`;
    row.querySelector('label').textContent = label;
    const swatch = row.querySelector('.swatch');
    const hex = row.querySelector('.hex');
    const panel = row.querySelector('.hsv');
    const names = { h: 'Hue', s: 'Saturation', v: 'Brightness' };
    const sliders = {};
    for (const k of ['h', 's', 'v']) {
      const r = panel.querySelector('.hsv-' + k).parentElement;
      r.querySelector('span').textContent = names[k];
      sliders[k] = { input: r.querySelector('input'), out: r.querySelector('output') };
      Object.assign(sliders[k].input, { min: 0, max: k === 'h' ? 359 : 100, step: 1 });
      sliders[k].input.setAttribute('aria-label', label + ' ' + names[k].toLowerCase());
    }
    swatch.setAttribute('aria-label', 'Adjust ' + label.toLowerCase());

    let hsv = hexToHsv(value), current = value;
    function paint(skipHex) {
      const { h, s, v } = hsv;
      swatch.style.background = current;
      if (!skipHex) hex.value = current;
      sliders.h.out.textContent = Math.round(h) + '°';
      sliders.s.out.textContent = Math.round(s) + '%';
      sliders.v.out.textContent = Math.round(v) + '%';
      for (const k of ['h', 's', 'v']) sliders[k].input.value = Math.round(hsv[k]);
      // Each track shows what moving that slider would do.
      sliders.h.input.style.setProperty('--track', 'linear-gradient(to right,' +
        [0, 60, 120, 180, 240, 300, 359].map((x) => hsvToHex(x, Math.max(s, 25), Math.max(v, 35))).join(',') + ')');
      sliders.s.input.style.setProperty('--track', `linear-gradient(to right,${hsvToHex(h, 0, v)},${hsvToHex(h, 100, v)})`);
      sliders.v.input.style.setProperty('--track', `linear-gradient(to right,#000,${hsvToHex(h, s, 100)})`);
    }
    function commit(skipHex) {
      const next = hsvToHex(hsv.h, hsv.s, hsv.v);
      const changed = next !== current;
      current = next;
      paint(skipHex);
      if (changed) onInput(current);
    }
    for (const k of ['h', 's', 'v']) {
      sliders[k].input.addEventListener('input', () => { hsv[k] = +sliders[k].input.value; commit(); });
    }
    hex.addEventListener('input', () => {
      const c = parseHex(hex.value);
      hex.classList.toggle('bad', !c);
      if (!c || c === current) return;
      hsv = hexToHsv(c);
      current = c;
      paint(true);
      onInput(current);
    });
    hex.addEventListener('blur', () => { hex.classList.remove('bad'); hex.value = current; });
    hex.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') hex.blur(); });
    swatch.addEventListener('click', () => {
      const open = panel.hidden;
      panel.hidden = !open;
      swatch.setAttribute('aria-expanded', String(open));
    });
    paint();
    row.setValue = (c) => { hsv = hexToHsv(c); current = c; paint(); };   // without sending it
    return row;
  }

  function fmtFor(name, step) {
    if (name === 'particles') return (v) => Math.round(v).toLocaleString();
    const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
    return (v) => v.toFixed(decimals);
  }

  function setVisual(v, name, value) {
    if (engine && loadedVisual === v.id) engine.set(name, value);
    debounce('v:' + name, () => change({ visual_settings: { [v.id]: { [name]: value } } }));
  }

  // A visual with several parts can group their controls ("group" lines in visual.txt): each
  // group gets a tab, and only the chosen tab's controls show. Its other main controls (its
  // "main" line, in that order) show below; the rest fold away under "More settings", which
  // remembers whether it was left open.
  function renderParams(v) {
    const box = $('params');
    box.innerHTML = '';
    const rows = {};
    curVals = {}; defVals = {};
    let more = null, moreLabel = null;
    // Marks a control whose value differs from the visual's default with a dot by its name.
    // Marks a control whose value differs from the visual's default with a dot by its name;
    // clicking the dot puts that control back to its default.
    function mark(name) {
      rows[name].classList.toggle('changed', !sameVal(curVals[name], defVals[name]));
    }
    let tabs = [];
    function refresh() {
      for (const { btn, members } of tabs) btn.classList.toggle('changed', members.some((n) => rows[n].classList.contains('changed')));
      if (more) {
        const n = more.querySelectorAll(':scope > .changed').length;
        moreLabel.textContent = `More settings (${more.children.length - 1}${n ? `, ${n} changed` : ''})`;
      }
      renderLooks();
    }
    function add(name, def, build) {
      defVals[name] = def;
      curVals[name] = valueOf(v, name, def);
      const on = (x) => { curVals[name] = x; mark(name); refresh(); setVisual(v, name, x); };
      const row = rows[name] = build(curVals[name], on);
      const label = row.querySelector('label');
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'reset-dot';
      dot.title = 'Changed from default: click to reset';
      dot.setAttribute('aria-label', `Reset ${label.textContent} to its default`);
      dot.addEventListener('click', (ev) => {
        ev.preventDefault();   // it sits inside the label: don't also focus the control
        row.setValue(def);
        on(def);
      });
      label.appendChild(dot);
      mark(name);
    }
    for (const b of config.builtins) {
      if (b.particles_only && v.type !== 'particles') continue;
      add(b.name, v.settings[b.name], (val, on) => addHelp(sliderRow('b-' + b.name, b.label, b.min, b.max, b.step,
        val, fmtFor(b.name, b.step), on), b.help));
    }
    for (const p of v.params) {
      add(p.uniform, p.default, (val, on) => addHelp(p.kind === 'color'
        ? colorRow('p-' + p.uniform, p.label, val, on)
        : p.kind === 'choice' ? choiceRow('p-' + p.uniform, p.label, p.options, val, on)
        : sliderRow('p-' + p.uniform, p.label, p.min, p.max, p.step, val, fmtFor(p.uniform, p.step), on), p.help));
    }
    const groups = (v.groups || []).map((g) => ({ name: g.name, members: g.members.filter((n) => rows[n]) }))
      .filter((g) => g.members.length);
    const grouped = new Set(groups.flatMap((g) => g.members));
    if (groups.length) {
      const key = 'holocloud-tab-' + v.id;
      let active = Math.min(Number(localStorage.getItem(key)) || 0, groups.length - 1);
      const bar = document.createElement('div');
      bar.className = 'segmented param-tabs';
      bar.setAttribute('role', 'tablist');
      bar.setAttribute('aria-label', 'Parts of the visual');
      bar.style.gridTemplateColumns = `repeat(${groups.length}, 1fr)`;
      box.appendChild(bar);
      tabs = groups.map((g, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.id = `tab-${v.id}-${i}`;
        btn.innerHTML = '<span></span>';
        btn.firstChild.textContent = g.name;
        const panel = document.createElement('div');
        panel.className = 'tab-panel';
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', btn.id);
        g.members.forEach((n) => panel.appendChild(rows[n]));
        btn.addEventListener('click', () => { active = i; localStorage.setItem(key, String(i)); pick(); });
        bar.appendChild(btn);
        box.appendChild(panel);
        return { btn, panel, members: g.members };
      });
      const pick = () => tabs.forEach(({ btn, panel }, i) => {
        btn.setAttribute('aria-selected', String(i === active));
        panel.hidden = i !== active;
      });
      pick();
    }
    const free = Object.keys(rows).filter((n) => !grouped.has(n));
    const main = (v.main || []).filter((n) => rows[n] && !grouped.has(n));
    // Without a main line, everything shows, unless there are tabs: then the rest is "more".
    const up = main.length ? main : (groups.length ? [] : free);
    const rest = free.filter((n) => !up.includes(n));
    for (const n of up) box.appendChild(rows[n]);
    if (rest.length) {
      more = document.createElement('details');
      more.className = 'more';
      more.open = localStorage.getItem('holocloud-more') === '1';
      more.innerHTML = '<summary><span class="chev" aria-hidden="true"></span><span></span></summary>';
      moreLabel = more.querySelector('summary span:last-child');
      more.addEventListener('toggle', () => localStorage.setItem('holocloud-more', more.open ? '1' : '0'));
      rest.forEach((n) => more.appendChild(rows[n]));
      box.appendChild(more);
    }
    refresh();
  }

  async function showVisual(reload) {
    const v = currentVisual();
    $('visual-select').value = v.id;
    $('visual-desc').textContent = v.description;
    renderParams(v);
    if (!engine) return;
    try {
      if (reload || loadedVisual !== v.id) { await engine.load(v.id); loadedVisual = v.id; }
      for (const [k, val] of Object.entries(config.state.visuals[v.id] || {})) engine.set(k, val);
    } catch (e) {
      toast('Preview: ' + e.message, true);
    }
  }

  // ---------- schedule ----------
  function renderSchedule() {
    const box = $('days');
    box.innerHTML = '';
    for (const [id, label] of DAYS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(config.state.schedule.days.includes(id)));
      b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on));
        const days = [...box.querySelectorAll('button')]
          .map((x, i) => x.getAttribute('aria-pressed') === 'true' ? DAYS[i][0] : null).filter(Boolean);
        debounce('days', () => change({ schedule: { days } }));
      });
      box.appendChild(b);
    }
    $('on-time').value = config.state.schedule.on;
    $('off-time').value = config.state.schedule.off;
  }
  for (const [id, key] of [['on-time', 'on'], ['off-time', 'off']]) {
    $(id).addEventListener('change', (ev) => {
      if (ev.target.value) change({ schedule: { [key]: ev.target.value } });
    });
  }

  // ---------- brightness ----------
  const lightSliders = [['min-b', 'min_brightness', pct], ['max-b', 'max_brightness', pct],
                        ['fixed-b', 'fixed_brightness', pct], ['smooth', 'smoothing_seconds', (v) => v + ' s']];
  function renderLight() {
    const L = config.state.light;
    for (const [id, key, fmt] of lightSliders) { $(id).value = L[key]; $(id + '-out').textContent = fmt(L[key]); }
    $('dark-lux').value = L.dark_lux;
    $('bright-lux').value = L.bright_lux;
  }
  for (const [id, key, fmt] of lightSliders) {
    $(id).addEventListener('input', (ev) => {
      const v = +ev.target.value;
      $(id + '-out').textContent = fmt(v);
      debounce('l:' + key, () => change({ light: { [key]: v } }).then((ok) => { if (!ok) renderLight(); }));
    });
  }
  for (const [id, key] of [['dark-lux', 'dark_lux'], ['bright-lux', 'bright_lux']]) {
    $(id).addEventListener('change', (ev) => {
      const v = parseFloat(ev.target.value);
      if (!(v > 0)) { renderLight(); return; }
      change({ light: { [key]: v } }).then((ok) => { if (!ok) renderLight(); });
    });
  }

  // ---------- Wi-Fi ----------
  // Normally a line saying which network the Pi is on, with a way to switch. While the setup
  // hotspot is up, a list of networks to join. The card always stays in the same place.
  let wifi = null, wifiPick = null, wifiSent = false;

  function bars(signal) { return signal >= 70 ? '▂▄▆█' : signal >= 45 ? '▂▄▆' : signal >= 20 ? '▂▄' : '▂'; }

  function renderWifiList() {
    const box = $('wifi-list');
    box.innerHTML = '';
    const items = [...wifi.networks.map((n) => ({ ...n, other: false })), { ssid: '', other: true, secure: true }];
    for (const n of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      const picked = wifiPick && wifiPick.other === n.other && wifiPick.ssid === n.ssid;
      b.setAttribute('aria-checked', String(!!picked));
      if (n.other) {
        b.innerHTML = '<span class="net-name"></span>';
        b.querySelector('.net-name').textContent = 'Other network (hidden)…';
      } else {
        b.innerHTML = '<span class="net-name"></span><span class="net-meta"></span>';
        b.querySelector('.net-name').textContent = n.ssid;
        b.querySelector('.net-meta').textContent = (n.secure ? '🔒 ' : '') + bars(n.signal);
        b.querySelector('.net-meta').setAttribute('aria-label', (n.secure ? 'secured, ' : 'open, ') + 'signal ' + n.signal + '%');
      }
      b.addEventListener('click', () => { wifiPick = n; renderWifiList(); updateWifiFields(); });
      box.appendChild(b);
    }
  }

  function updateWifiFields() {
    const other = !!(wifiPick && wifiPick.other);
    $('wifi-ssid-wrap').hidden = !other;
    const needsPw = !wifiPick || wifiPick.secure;
    $('wifi-pw-wrap').hidden = !needsPw;
    $('wifi-show-wrap').hidden = !needsPw;
    if (other) $('wifi-ssid').focus(); else if (wifiPick && needsPw) $('wifi-pw').focus();
  }

  function renderWifi() {
    const card = $('wifi-card');
    if (!wifi || !wifi.available) { card.hidden = true; return; }
    card.hidden = false;
    const setup = wifi.mode === 'setup' || wifi.mode === 'connecting';
    $('wifi-normal').hidden = setup;
    $('wifi-form').hidden = wifi.mode !== 'setup' || wifiSent;
    $('wifi-err').textContent = wifi.error || '';
    if (!setup) {
      const addr = wifi.addresses && wifi.addresses.length ? ` (${wifi.addresses[0]})` : '';
      $('wifi-now').textContent = wifi.ssid ? `Connected to ${wifi.ssid}${addr}.` : 'Not connected to Wi-Fi.';
    }
    if (wifi.mode === 'setup' && !wifiSent) renderWifiList();
    $('wifi-scan').disabled = !!wifi.scanning;
    $('wifi-scan').textContent = wifi.scanning ? 'Scanning…' : 'Rescan networks';
    $('wifi-scanning').hidden = !wifi.scanning;
    const after = $('wifi-after');
    after.hidden = !(wifiSent || wifi.mode === 'connecting');
  }

  async function pollWifi() {
    try { wifi = await api('/api/wifi'); } catch (e) { return; }
    if (wifi.mode === 'setup' && wifiSent && wifi.error) wifiSent = false;  // it came back: try again
    renderWifi();
  }

  $('wifi-show').addEventListener('change', (ev) => { $('wifi-pw').type = ev.target.checked ? 'text' : 'password'; });

  $('wifi-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!wifiPick) { $('wifi-err').textContent = 'Pick a network first.'; return; }
    const ssid = wifiPick.other ? $('wifi-ssid').value.trim() : wifiPick.ssid;
    const password = wifiPick.secure ? $('wifi-pw').value : '';
    if (!ssid) { $('wifi-err').textContent = 'Type the network name.'; return; }
    if (wifiPick.secure && wifiPick.other === false && password.length < 8) {
      $('wifi-err').textContent = 'Wi-Fi passwords are at least 8 characters.'; return;
    }
    try {
      wifi = await api('/api/wifi', { ssid, password, hidden: wifiPick.other });
    } catch (e) {
      if (e.status === 401 && await askLogin()) return $('wifi-form').requestSubmit();
      $('wifi-err').textContent = e.message || 'Could not start joining';
      return;
    }
    wifiSent = true;
    $('wifi-pw').value = '';
    $('wifi-after').textContent = `Joining ${ssid}. Your phone will drop off the Holocloud network now. ` +
      'Watch the screen: once joined it shows the new address to open. If it can\'t join, the ' +
      'Holocloud network comes back with the reason; join it again to retry.';
    renderWifi();
  });

  $('wifi-scan').addEventListener('click', async () => {
    const go = async () => {
      try { wifi = await api('/api/wifi', { action: 'scan' }); renderWifi(); }
      catch (e) {
        if (e.status === 401 && await askLogin()) return go();
        toast(e.message || 'Could not scan', true);
      }
    };
    go();
  });

  $('wifi-switch').addEventListener('click', async () => {
    const leaving = wifi && wifi.ssid ? `leave ${wifi.ssid} and ` : '';
    if (!confirm(`The Holocloud will ${leaving}start its own setup network. You'll need to be near the ` +
                 'screen to read its password. If nobody joins, it goes back to its saved networks after a few minutes. Continue?')) return;
    const go = async () => {
      try { wifi = await api('/api/wifi', { action: 'setup' }); toast('Starting setup network'); renderWifi(); }
      catch (e) {
        if (e.status === 401 && await askLogin()) return go();
        toast(e.message || 'Could not start setup', true);
      }
    };
    go();
  });

  // ---------- start ----------
  async function init() {
    try {
      config = await api('/api/config');
    } catch (e) {
      $('pill').textContent = 'Offline';
      $('pill').className = 'pill err';
      return;
    }
    updateAuthButton();
    renderMode();
    renderVisualPicker();
    renderSchedule();
    renderLight();
    try {
      engine = new HoloEngine($('preview'), { base: '/', size: 360, onFps: (f) => { $('fps').textContent = `Preview ${f} fps`; } });
      engine.start();
    } catch (e) {
      $('fps').textContent = 'Preview needs WebGL';
    }
    await showVisual();
    pollStatus();
    setInterval(pollStatus, 2000);
    pollWifi();
    setInterval(pollWifi, 4000);
  }
  init();
})();
