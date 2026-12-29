// holo-engine.js: plays holocloud visuals in a browser with WebGL 1, using the exact
// shader files the Pi uses and the same four passes as src/holocloud.c.
// Used by the web UI's live preview and by preview/gpu-preview.html.
//
//   const engine = new HoloEngine(canvas, { base: '/', size: 480 });
//   await engine.load('murmur');           // reads visuals/<id>/visual.txt
//   engine.set('speed', 1.5);                       // builtin setting
//   engine.set('uColorDeep', '#ff3366');            // shader uniform (number, [..] or #hex)
//   engine.start();
(function (global) {
  'use strict';

  const BUILTINS = ['particles', 'point', 'gain', 'glow', 'speed', 'period', 'brightness'];

  // Splits a visual.txt line into words; "double quoted" words may contain spaces.
  function tokenize(line) {
    const out = [];
    const re = /"([^"]*)"|(\S+)/g;
    let m;
    const hash = line.search(/(^|\s)#(?![0-9a-fA-F]{6}\b)/);  // comment, but not a #rrggbb colour
    const text = hash >= 0 ? line.slice(0, hash) : line;
    while ((m = re.exec(text))) out.push(m[1] !== undefined ? m[1] : m[2]);
    return out;
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }

  // Parses visual.txt into { name, description, type, settings, params[] }.
  function parseVisual(text) {
    const v = { name: '', description: '', type: 'particles', settings: {}, params: [], uniforms: [] };
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const word = line.split(/\s+/)[0];
      const rest = line.slice(word.length).trim();
      if (word === 'name') { v.name = rest; continue; }
      if (word === 'description') { v.description = rest; continue; }
      const t = tokenize(line);
      if (word === 'type') v.type = t[1] === 'fragment' ? 'fragment' : 'particles';
      else if (word === 'period') v.settings.period = parseFloat(t[1]);
      else if (word === 'default' && t.length >= 3) v.settings[t[1]] = parseFloat(t[2]);
      else if (word === 'uniform' && t.length >= 3) v.uniforms.push([t[1], t.slice(2, 6).map(Number)]);
      else if (word === 'seeds' && t.length >= 3) v.seedsBy = { uniform: t[1], blocks: parseInt(t[2], 10) || 1 };
      else if (word === 'sim' && t.length >= 3) v.sim = { size: parseInt(t[1], 10) || 128, rate: t[2], warm: parseInt(t[3], 10) || 0 };
      else if (word === 'param' && t.length >= 4) {
        if (t[2] === 'color') v.params.push({ uniform: t[1], kind: 'color', label: t[3], default: t[4], help: t[5] || '' });
        else if (t[2] === 'choice') v.params.push({
          uniform: t[1], kind: 'choice', label: t[3], default: parseInt(t[4], 10) || 0,
          options: (t[5] || '').split('|'), help: t[6] || '',
        });
        else if (t[2] === 'float') v.params.push({
          uniform: t[1], kind: 'float', label: t[3],
          min: parseFloat(t[4]), max: parseFloat(t[5]), step: parseFloat(t[6]), default: parseFloat(t[7]),
          help: t[8] || '',
        });
      }
    }
    return v;
  }

  let rng = 0x9E3779B9 >>> 0;
  function frand() {
    rng ^= rng << 13; rng >>>= 0; rng ^= rng >>> 17; rng ^= rng << 5; rng >>>= 0;
    return (rng >>> 8) / 16777216;
  }

  class HoloEngine {
    constructor(canvas, opts = {}) {
      this.base = opts.base || '/';
      this.size = opts.size || 480;
      this.mirrorX = !!opts.mirrorX; this.mirrorY = !!opts.mirrorY; this.rotate = opts.rotate || 0;
      this.onFps = opts.onFps || null;
      canvas.width = canvas.height = this.size;
      const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
      if (!gl) throw new Error('WebGL is not available in this browser');
      this.gl = gl;
      this.cache = {};
      this.visual = null;
      this.settings = {};
      this.uniforms = {};
      this.t = 0;
      this.running = false;
      this._setupShared = null;
    }

    async _text(path) {
      if (!(path in this.cache)) {
        const r = await fetch(this.base + path, { cache: 'no-cache' });
        this.cache[path] = r.ok ? await r.text() : null;
      }
      return this.cache[path];
    }

    async _shader(visualId, name) {
      return (await this._text(`visuals/${visualId}/${name}`)) ?? (await this._text(`shaders/${name}`));
    }

    _compile(type, src, name) {
      const gl = this.gl;
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`);
      return s;
    }

    _program(vsSrc, fsSrc, attr0, label) {
      const gl = this.gl;
      const p = gl.createProgram();
      gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vsSrc, label + ' (vertex)'));
      gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fsSrc, label + ' (fragment)'));
      gl.bindAttribLocation(p, 0, attr0);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${label}: ${gl.getProgramInfoLog(p)}`);
      return p;
    }

    // A texture to draw into. sim: nearest-pixel lookups that wrap round the edges (a simulation's
    // state; its size must be a power of two).
    _target(w, h, sim = false) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const filter = sim ? gl.NEAREST : gl.LINEAR, wrap = sim ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter],
                            [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fbo, w, h };
    }

    async _shared() {
      if (this._setupShared) return;
      const gl = this.gl, S = this.size, bs = Math.floor(S / 4);
      const quad = await this._text('shaders/quad.vert');
      this.pBlur = this._program(quad, await this._text('shaders/blur.frag'), 'aPos', 'blur');
      this.pComp = this._program(quad, await this._text('shaders/composite.frag'), 'aPos', 'composite');
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.tD = this._target(S, S); this.tC = this._target(S, S);
      this.tA = this._target(bs, bs); this.tB = this._target(bs, bs);
      this._setupShared = true;
    }

    // Loads visuals/<id>. Resets settings to the visual's defaults.
    async load(id) {
      await this._shared();
      const text = await this._text(`visuals/${id}/visual.txt`);
      if (text == null) throw new Error(`no visual.txt for "${id}"`);
      const info = parseVisual(text);
      const quad = await this._text('shaders/quad.vert');
      let main, tone = null;
      if (info.type === 'particles') {
        main = this._program(await this._shader(id, 'particles.vert'), await this._shader(id, 'points.frag'), 'aSeed', id);
        tone = this._program(quad, await this._shader(id, 'tonemap.frag'), 'aPos', id + ' tonemap');
      } else {
        main = this._program(quad, await this._shader(id, 'scene.frag'), 'aPos', id);
      }
      // The visual's own particles (seeds.bin: 4 float32s each), if it has them.
      let seeds = null;
      if (info.type === 'particles') {
        const r = await fetch(`${this.base}visuals/${id}/seeds.bin`, { cache: 'no-cache' });
        if (r.ok) seeds = new Float32Array(await r.arrayBuffer());
        if (seeds && seeds.length < 4) seeds = null;
      }
      // Its simulation, if it has one: sim.frag steps a state texture that lasts between frames.
      if (this.sim) for (const t of [...this.sim.t, this.sim.ev]) if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fbo); }
      let sim = null;
      if (info.type === 'particles' && info.sim) {
        const n = info.sim.size;
        sim = { prog: this._program(quad, await this._shader(id, 'sim.frag'), 'aPos', id + ' sim'),
                t: [this._target(n, n, true), this._target(n, n, true)], cur: 0, acc: 0, steps: 0, size: n };
        // If sim.frag uses uEvent, each step starts with a one-pixel pre-pass (uPass 1) whose
        // result the step proper reads as uEvent: work that's the same for every cell, done once.
        if (this.gl.getUniformLocation(sim.prog, 'uEvent')) sim.ev = this._target(1, 1, true);
      }
      this.sim = sim;
      this.count = -1;  // refill the particle buffer for this visual
      const keepBrightness = this.settings.brightness ?? 1;
      this.visual = { id, info, main, tone, seeds };
      this.settings = Object.assign({ particles: 60000, point: 1, gain: 0.7, glow: 0.9, speed: 1, period: 3600 },
                                    info.settings, { brightness: keepBrightness });
      this.uniforms = {};
      for (const [name, val] of info.uniforms) this.uniforms[name] = val;  // fixed values
      for (const p of info.params) this.set(p.uniform, p.default);
      this.t = 0;
      return info;
    }

    set(name, value) {
      if (BUILTINS.includes(name)) { this.settings[name] = +value; return; }
      if (typeof value === 'string' && value.startsWith('#')) value = hexToRgb(value);
      this.uniforms[name] = Array.isArray(value) ? value.map(Number) : [Number(value)];
    }

    _ensureParticles(n) {
      const seeds = this.visual && this.visual.seeds, by = seeds && this.visual.info.seedsBy;
      const blocks = by && by.blocks > 1 ? by.blocks : 1;
      const block = blocks > 1 ? Math.min(blocks - 1, Math.max(0, Math.round((this.uniforms[by.uniform] || [0])[0]))) : 0;
      if (this.count === n && this.block === block) return;
      const gl = this.gl, d = new Float32Array(n * 4);
      if (seeds) {
        // the chosen block of the visual's own particles, repeated if it asks for more
        const per = Math.floor(seeds.length / 4 / blocks) * 4, start = per * block;
        for (let i = 0; i < d.length; i++) d[i] = seeds[start + i % per];
      } else for (let i = 0; i < d.length; i++) d[i] = frand();
      this.block = block;
      if (!this.pv) this.pv = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pv);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      this.count = n;
    }

    _applyUniforms(p) {
      const gl = this.gl;
      for (const [name, v] of Object.entries(this.uniforms)) {
        const loc = gl.getUniformLocation(p, name);
        if (!loc) continue;
        [null, gl.uniform1fv, gl.uniform2fv, gl.uniform3fv, gl.uniform4fv][Math.min(4, v.length)].call(gl, loc, v);
      }
    }

    _quad() {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    _bind(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); }

    frame(dt) {
      if (!this.visual) return;
      const gl = this.gl, s = this.settings, S = this.size, v = this.visual;
      const ident = new Float32Array([1, 0, 0, 1]);
      this.t = (this.t + dt * s.speed) % s.period;
      const U = (p, n) => gl.getUniformLocation(p, n);
      // The real date, as the renderer gives it: days since J2000 (2000-01-01 11:58:56 UTC).
      const days = (Date.now() / 1000 - 946727935.816) / 86400;
      // and the local time of day, in seconds since midnight (unless a test pins it with this.clock)
      const now = new Date();
      const clock = this.clock ?? (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() + now.getMilliseconds() / 1000);

      if (v.info.type === 'particles' && this.sim) {
        // Step the simulation: its sim line's uniform gives the steps a second, at most 16 a
        // frame; the first <warm> steps run 16 a frame, to get it going.
        const m = this.sim, rate = (this.uniforms[v.info.sim.rate] || [10])[0];
        m.acc = Math.min(m.acc + dt * s.speed * rate, 16);
        if (m.steps < v.info.sim.warm) m.acc = Math.max(m.acc, Math.min(16, v.info.sim.warm - m.steps));
        gl.useProgram(m.prog);
        gl.uniformMatrix2fv(U(m.prog, 'uUV'), false, ident); this._applyUniforms(m.prog);
        gl.uniform1i(U(m.prog, 'uState'), 0); gl.uniform1f(U(m.prog, 'uSimSize'), m.size);
        gl.uniform1f(U(m.prog, 'uTime'), this.t); gl.uniform1f(U(m.prog, 'uClock'), clock);
        if (m.ev) gl.uniform1i(U(m.prog, 'uEvent'), 1);
        for (; m.acc >= 1 || m.steps === 0; m.acc = Math.max(m.acc - 1, 0)) {
          gl.uniform1f(U(m.prog, 'uStep'), m.steps);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.t[m.cur].tex);
          if (m.ev) {   // the one-pixel pre-pass (its own texture unbound first: it can't be read while drawn into)
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
            this._bind(m.ev); gl.uniform1f(U(m.prog, 'uPass'), 1); this._quad();
            gl.uniform1f(U(m.prog, 'uPass'), 0);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.ev.tex); gl.activeTexture(gl.TEXTURE0);
          }
          this._bind(m.t[1 - m.cur]); this._quad();
          m.cur = 1 - m.cur; m.steps++;
        }
      }
      if (v.info.type === 'particles') {
        const n = Math.round(s.particles);
        this._ensureParticles(n);
        const gain = s.gain * 1.2 * (S / 420) ** 2 * (40000 / n) / (s.point ** 2) / 8;
        this._bind(this.tD); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(v.main); this._applyUniforms(v.main);
        gl.uniform1f(U(v.main, 'uTime'), this.t); gl.uniform1f(U(v.main, 'uDays'), days);
        gl.uniform1f(U(v.main, 'uClock'), clock); gl.uniform1f(U(v.main, 'uGain'), gain); gl.uniform1f(U(v.main, 'uPoint'), s.point);
        if (this.sim) {
          // the simulation's latest state (texture unit 2) and the one before (unit 3), and how
          // far on toward the next step it is, to blend between them for smooth motion
          const m = this.sim;
          gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, m.t[m.cur].tex);
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, m.t[1 - m.cur].tex);
          gl.uniform1i(U(v.main, 'uState'), 2); gl.uniform1i(U(v.main, 'uStatePrev'), 3);
          gl.uniform1f(U(v.main, 'uSimSize'), m.size); gl.uniform1f(U(v.main, 'uSimFrac'), Math.min(m.acc, 1));
          gl.activeTexture(gl.TEXTURE0);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.pv); gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND);
        this._bind(this.tC); gl.useProgram(v.tone);
        gl.uniformMatrix2fv(U(v.tone, 'uUV'), false, ident); gl.uniform1i(U(v.tone, 'uTex'), 0);
        this._applyUniforms(v.tone); gl.uniform1f(U(v.tone, 'uTime'), this.t); gl.uniform1f(U(v.tone, 'uDays'), days);
        gl.uniform1f(U(v.tone, 'uClock'), clock);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tD.tex); this._quad();
      } else {
        this._bind(this.tC); gl.useProgram(v.main);
        gl.uniformMatrix2fv(U(v.main, 'uUV'), false, ident); this._applyUniforms(v.main);
        gl.uniform1f(U(v.main, 'uTime'), this.t); gl.uniform1f(U(v.main, 'uDays'), days);
        gl.uniform1f(U(v.main, 'uClock'), clock); gl.uniform2f(U(v.main, 'uResolution'), S, S);
        this._quad();
      }

      const step = 0.0143 / 2;
      if (s.glow > 0) {
        gl.useProgram(this.pBlur);
        gl.uniformMatrix2fv(U(this.pBlur, 'uUV'), false, ident); gl.uniform1i(U(this.pBlur, 'uTex'), 0);
        gl.activeTexture(gl.TEXTURE0);
        this._bind(this.tA); gl.bindTexture(gl.TEXTURE_2D, this.tC.tex); gl.uniform2f(U(this.pBlur, 'uStep'), step, 0); this._quad();
        this._bind(this.tB); gl.bindTexture(gl.TEXTURE_2D, this.tA.tex); gl.uniform2f(U(this.pBlur, 'uStep'), 0, step); this._quad();
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, S, S);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.pComp);
      const a = this.rotate * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      const sx = this.mirrorX ? -1 : 1, sy = this.mirrorY ? -1 : 1;
      gl.uniformMatrix2fv(U(this.pComp, 'uUV'), false, new Float32Array([co * sx, si * sx, -si * sy, co * sy]));
      gl.uniform1i(U(this.pComp, 'uColor'), 0); gl.uniform1i(U(this.pComp, 'uGlow'), 1);
      gl.uniform1f(U(this.pComp, 'uGlowAmt'), s.glow); gl.uniform1f(U(this.pComp, 'uBright'), s.brightness);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.glow > 0 ? this.tB.tex : null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tC.tex); this._quad();
    }

    start() {
      if (this.running) return;
      this.running = true;
      let last = performance.now(), frames = 0, acc = 0;
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        try { this.frame(dt); } catch (e) { console.error(e); }
        frames++; acc += dt;
        if (acc >= 1) { if (this.onFps) this.onFps(Math.round(frames / acc)); frames = 0; acc = 0; }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    stop() { this.running = false; }
  }

  HoloEngine.parseVisual = parseVisual;
  global.HoloEngine = HoloEngine;
})(window);
