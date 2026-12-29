// Stands in for the Pi in the shared web UI (see build.py): answers the controller's API calls
// from this browser's own storage, so app.js and holo-engine.js run unchanged. Also gives the
// preview page the settings to follow. Loads after config.js and holo-engine.js.
(function () {
  'use strict';

  const DATA = window.HOLOCLOUD_SHARE, KEY = 'holocloud-share', MAX_LOOKS = 30;
  const BASE = new URL('../', document.currentScript.src).href;   // the holocloud-web folder
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const find = (id) => DATA.visuals.find((v) => v.id === id);

  function read() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* no storage, or damaged */ }
    if (!isObj(saved)) saved = {};
    return {
      visual: find(saved.visual) ? saved.visual : (find('murmur') || DATA.visuals[0]).id,
      visuals: isObj(saved.visuals) ? saved.visuals : {},
      looks: isObj(saved.looks) ? saved.looks : {},
      // Not shown here, but app.js expects them.
      mode: 'on', schedule: { days: [], on: '00:00', off: '00:00' },
      light: { min_brightness: 0.3, max_brightness: 1, dark_lux: 5, bright_lux: 400, smoothing_seconds: 8, fixed_brightness: 1 },
    };
  }
  let state = read();

  // The same changes controller/holocloud-controller.py makes in update() and _looks().
  function update(body) {
    const st = copy(state);
    const need = (id) => { if (!find(id)) throw new Error('unknown visual'); return id; };
    if ('visual' in body) st.visual = need(body.visual);
    if ('reset_visual' in body) delete st.visuals[need(body.reset_visual)];
    for (const [id, settings] of Object.entries(body.visual_settings || {})) {
      st.visuals[need(id)] = Object.assign({}, st.visuals[id], settings);
    }
    for (const action of ['save_look', 'load_look', 'delete_look']) {
      const req = body[action];
      if (!req) continue;
      const id = need(req.visual), name = String(req.name || '').trim().replace(/\s+/g, ' ');
      if (!name || name.length > 40) throw new Error('Give the look a name (up to 40 characters)');
      const looks = new Map(Object.entries(st.looks[id] || {}));
      if (action === 'save_look') {
        if (!looks.has(name) && looks.size >= MAX_LOOKS) throw new Error(`You can save up to ${MAX_LOOKS} looks; delete one first`);
        looks.set(name, copy(st.visuals[id] || {}));
      } else if (!looks.has(name)) throw new Error(`No look called ${name}`);
      else if (action === 'delete_look') looks.delete(name);
      else st.visuals[id] = copy(looks.get(name));
      st.looks[id] = Object.fromEntries(looks);
    }
    state = st;
    try {
      localStorage.setItem(KEY, JSON.stringify({ visual: st.visual, visuals: st.visuals, looks: st.looks }));
    } catch (e) { /* storage is off: settings last until the page closes */ }
  }

  const config = () => ({ visuals: DATA.visuals, builtins: DATA.builtins, state: copy(state), auth_required: false, signed_in: true });

  function answer(path, opts) {
    if (path === '/api/config') return [200, config()];
    if (path === '/api/state') {
      try { update(JSON.parse(opts.body)); } catch (e) { return [400, { error: e.message }]; }
      return [200, config()];
    }
    if (path === '/api/status') {
      return [200, { time: ' '.repeat(19), hostname: '', showing: true, mode: 'on', in_schedule: true, lux: null,
                     brightness: 1, light_sensor: false, backlight: 'none', renderer_running: true, time_synced: null }];
    }
    if (path === '/api/wifi') return [200, { available: false }];
    return [404, { error: 'not found' }];
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    const text = String(url);
    if (text.startsWith('/api/')) {
      const [status, body] = answer(text, opts || {});
      return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    }
    // Most visuals have no files of some kinds (they use the shared ones): don't ask the website.
    if (text.startsWith(BASE + 'visuals/') && !DATA.files.includes(text.slice(BASE.length))) return new Response('', { status: 404 });
    return realFetch(url, opts);
  };

  // The web UI looks for the shaders at the top of the site; here they're in this folder.
  const Engine = window.HoloEngine;
  window.HoloEngine = class extends Engine {
    constructor(canvas, opts) { super(canvas, Object.assign({}, opts, { base: BASE })); }
  };

  // For the preview page: the visual and every one of its settings, defaults filled in.
  window.holocloudShown = function () {
    const st = read(), v = find(st.visual);
    const all = Object.assign({}, v.settings);
    for (const p of v.params) all[p.uniform] = p.default;
    return { id: v.id, name: v.name, settings: Object.assign(all, st.visuals[v.id]) };
  };
  window.HOLOCLOUD_SHARE_KEY = KEY;
})();
