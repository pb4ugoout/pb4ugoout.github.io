// Atom. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// One element at a time, from the table make_data.py writes (uElem): a nucleus of Z protons and
// A - Z neutrons, small balls packed in a sphere; up to 7 electron shells, each a ring tipped at
// its own angle and slowly turning, with that shell's electrons spaced evenly round it, inner
// shells going faster; and the element's atomic number (top left) and symbol (bottom right), as
// on a periodic table, drawn in particles with a 5x7 pixel font (uFont), facing the viewer, in
// the corners so the outer orbits don't cover them (still inside a round screen).
//
// uElement 0 cycles through all 118, uHold seconds each, timed by uClock (local seconds since
// midnight) so the cycle doesn't jump when uTime wraps; otherwise it holds element uElement.
// Each element builds in (electrons spiralling in from outside) and leaves (flying outward).
//
// Particles (by aSeed.w): nucleus (28%), electrons (30%), orbit rings (30%), label (12%).
// Each part's particles are shared among however many nucleons, electrons or shells there are,
// and brightened to match, so every electron looks the same from hydrogen to oganesson.
// vCol is light in real colours; points.frag adds it up and tonemap.frag exposes it.
//
// The light adds up in an 8-bit image, so a particle worth less than 1/255 would add nothing at
// all: a light element shares many particles among few parts, each one faint, and its nucleus,
// orbit or label could vanish (more so at a low ink density or high particle count). So each
// particle's light is rounded to a whole 1/255 step at random, up or down in proportion: a
// particle worth a quarter step adds a full step one time in four. The average stays the same.
attribute vec4 aSeed;

uniform float uTime;
uniform float uClock;
uniform float uGain;
uniform float uPoint;
uniform vec4 uElem[118];
uniform vec2 uFont[62];
uniform float uElement;
uniform float uHold;
uniform float uSpin;
uniform float uTurn;
uniform float uSize;
uniform float uLabel;
uniform float uNucleus;
uniform float uOrbits;
uniform float uSpread;      // scatter of the electrons and nucleons (not the rings or label)
uniform vec3 uColorElectron;
uniform vec3 uColorOrbit;
uniform vec3 uColorProton;
uniform vec3 uColorNeutron;
uniform vec3 uColorLabel;

varying vec3 vCol;

const float TAU = 6.2831853;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float PX = 0.016;              // label pixel size

// A cheap stand-in for sin() (within 2%): the Pi's GPU has no sine instruction.
float wv(float x) {
    float t = abs(fract(x * 0.15915494 - 0.25) - 0.5) * 2.0;
    return t * t * (6.0 - 4.0 * t) - 1.0;
}
vec2 cs(float a) {
    vec2 v = vec2(wv(a + 1.5707963), wv(a));
    return v * inversesqrt(dot(v, v));
}
float q(float w) { return floor(w / STEP + 0.5) * STEP; }
float gauss(float u, float v) { return sqrt(-2.0 * log(1.0 - 0.999 * u)) * wv(v * TAU); }
// A random number from 0 to 1 for nucleon j (and stream s), the same every frame.
float hash(float j, float s) {
    float x = fract((j + s * 17.0) * 0.1031);
    x *= x + 33.33;
    x *= x + x;
    return fract(x);
}
// 6-bit field number i (0-3) of a packed value. (Exact powers: the GPU's pow() is approximate.)
float field(float v, float i) {
    float d = i < 0.5 ? 1.0 : (i < 1.5 ? 64.0 : (i < 2.5 ? 4096.0 : 262144.0));
    return mod(floor((v + 0.5) / d), 64.0);
}
float shellCount(vec4 e, float n) {   // electrons in shell n (0 = K .. 6 = Q)
    return n < 3.5 ? field(e.x, n) : field(e.y, n - 4.0);
}
// Shell n's radius: spread from 0.24 to 0.68 however many shells there are.
float shellRadius(float n, float shells) {
    return shells < 1.5 ? 0.42 : mix(0.24, 0.68, n / (shells - 1.0));
}
// Each shell's ring is tipped its own way: about x, then about y (radians), spread so that no
// two lie close together.
float shellTilt(float n) {
    return n < 0.5 ? 1.1 : (n < 1.5 ? 0.4 : (n < 2.5 ? 1.45 : (n < 3.5 ? 0.75 : (n < 4.5 ? 1.25 : (n < 5.5 ? 0.55 : 0.95)))));
}
float shellTurn(float n) {
    return n < 0.5 ? 0.0 : (n < 1.5 ? 1.9 : (n < 2.5 ? 3.8 : (n < 3.5 ? 5.6 : (n < 4.5 ? 1.0 : (n < 5.5 ? 2.9 : 4.7)))));
}
// Turns v about x by a, then about y by b.
vec3 orient(vec3 v, float a, float b) {
    vec2 c = cs(a);
    v = vec3(v.x, v.y * c.x - v.z * c.y, v.y * c.y + v.z * c.x);
    vec2 d = cs(b);
    return vec3(v.x * d.x + v.z * d.y, v.y, -v.x * d.y + v.z * d.x);
}
// Is pixel (col, row) of glyph g lit? Rows count from the top.
float pixel(float g, float col, float row) {
    vec2 f = uFont[int(g)];
    float r = row < 3.5 ? row : row - 4.0;
    float d = r < 0.5 ? 1.0 : (r < 1.5 ? 32.0 : (r < 2.5 ? 1024.0 : 32768.0));
    float bits = mod(floor(((row < 3.5 ? f.x : f.y) + 0.5) / d), 32.0);
    float b = col < 0.5 ? 16.0 : (col < 1.5 ? 8.0 : (col < 2.5 ? 4.0 : (col < 3.5 ? 2.0 : 1.0)));
    return mod(floor((bits + 0.5) / b), 2.0);
}

void main() {
    float t = uTime;
    float k = aSeed.w;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);

    // Which element, and how far through its turn (0 arriving .. 1 leaving).
    float pick = floor(uElement + 0.5);
    float hold = max(uHold, 1.0);
    float idx = pick > 0.5 ? pick - 1.0 : mod(floor(uClock / hold), 118.0);
    float phase = pick > 0.5 ? 0.5 : fract(uClock / hold);
    float arrive = smoothstep(0.0, min(1.5 / hold, 0.3), phase);
    float leave = smoothstep(1.0 - min(0.8 / hold, 0.15), 1.0, phase);
    vec4 e = uElem[int(idx)];
    float Z = idx + 1.0;
    float A = e.w;
    float shells = 0.0;
    for (int n = 0; n < 7; n++) shells += step(0.5, shellCount(e, float(n)));

    vec3 p;
    vec3 col;
    bool label = false;
    if (k < 0.28) {
        // Nucleus: nucleon j, protons first; each a small ball at its own random spot in a sphere.
        float j = floor(aSeed.x * A);
        float rn = 0.024 * uNucleus * pow(A, 0.3333);
        float z = 2.0 * hash(j, 0.0) - 1.0;
        vec2 ph = cs(hash(j, 1.0) * TAU);
        float rr = rn * pow(hash(j, 2.0), 0.3333) * step(1.5, A);
        vec3 c = vec3(ph * sqrt(1.0 - z * z), z) * rr;
        float ball = 0.016 * uNucleus;
        p = c + vec3(gauss(aSeed.y, aSeed.z), gauss(aSeed.z, h2), gauss(h2, h3)) * ball * 0.45 * uSpread;
        // (big nuclei pile many nucleons up along each line of sight: dim each one a little so
        // they don't all run to white)
        col = (j < Z ? uColorProton : uColorNeutron) * 0.006 * A * min(1.0, 2.5 / pow(A, 0.3333)) * (1.0 - leave);
        p *= 0.6 + 0.4 * arrive;
    } else if (k < 0.58) {
        // Electron number g, on its shell.
        float g = floor(aSeed.x * Z);
        float n = 0.0, slot = 0.0, count = 1.0, before = 0.0;
        for (int i = 0; i < 7; i++) {
            float c = shellCount(e, float(i));
            if (g >= before && g < before + c) { n = float(i); slot = g - before; count = c; }
            before += c;
        }
        float r = shellRadius(n, shells);
        float dir = mod(n, 2.0) < 0.5 ? 1.0 : -1.0;
        float back = -log(1.0 - 0.99 * aSeed.y) * 0.05;   // a short tail behind each electron
        float a = slot / count * TAU + dir * (t * q(1.1 * uSpin / (n + 1.0)) - back) + n * 0.7;
        // arriving: spiral in from far out; leaving: fly outward
        float spread = 1.0 + 2.5 * (1.0 - arrive) + 3.0 * leave;
        a += dir * 2.0 * (1.0 - arrive);
        vec3 v = vec3(cs(a) * r * spread, 0.0) + vec3(gauss(aSeed.z, h1), gauss(h1, h3), gauss(h3, h2)) * 0.011 * uSpread;
        p = orient(v, shellTilt(n), shellTurn(n) + dir * t * q(0.02));
        col = (uColorElectron * 0.022 + vec3(0.03 * exp(-back * 80.0))) * Z * exp(-back * 15.0) * (1.0 - leave);
    } else if (k < 0.88) {
        // Orbit rings: one per occupied shell.
        float n = min(floor(aSeed.x * shells), shells - 1.0);
        float r = shellRadius(n, shells) * (1.0 + 2.5 * (1.0 - arrive) + 3.0 * leave);
        float dir = mod(n, 2.0) < 0.5 ? 1.0 : -1.0;
        vec3 v = vec3(cs(aSeed.y * TAU) * r, 0.0) + vec3(gauss(aSeed.z, h1), gauss(h1, h3), 0.0) * 0.003;
        p = orient(v, shellTilt(n), shellTurn(n) + dir * t * q(0.02));
        col = uColorOrbit * 0.06 * r * shells * uOrbits * arrive * (1.0 - leave);
    } else {
        // The label: the atomic number top left, the symbol bottom right.
        label = true;
        float top = step(0.95, k);   // 5% of particles for the number, 7% for the symbol
        float letters = mod(e.z, 32.0), second = floor(e.z / 32.0);
        float nch = top > 0.5 ? (Z < 9.5 ? 1.0 : (Z < 99.5 ? 2.0 : 3.0)) : (second > 0.5 ? 2.0 : 1.0);
        float ci = floor(aSeed.x * nch);
        float g;
        if (top > 0.5) {
            // digit ci of Z, most significant first
            float d = floor(Z / pow(10.0, nch - 1.0 - ci) + 0.001);
            g = mod(d, 10.0);
        } else {
            g = ci < 0.5 ? 10.0 + letters : 35.0 + second;
        }
        float px = floor(aSeed.y * 5.0), py = floor(aSeed.z * 7.0);
        float lit = pixel(g, px, py);
        float scale = top > 0.5 ? 0.75 : 1.0;
        float x = ((ci - nch * 0.5) * 6.0 + px + 0.5 + (h1 - 0.5) * 0.8) * PX * scale;
        float y = (3.5 - py - (h2 - 0.5) * 0.8) * PX * scale;
        p = vec3(x, y, 0.0) + (top > 0.5 ? vec3(-0.6, 0.6, 0.0) : vec3(0.6, -0.6, 0.0));
        float fade = smoothstep(0.0, 0.08, phase) * (1.0 - leave);
        if (pick > 0.5) fade = 1.0;
        col = uColorLabel * 0.03 * lit * uLabel * fade * (top > 0.5 ? 0.8 : 1.0);
    }

    if (!label) {
        // The whole atom turns slowly about the vertical and leans a little.
        vec2 r = cs(t * q(0.06 * uTurn));
        p = vec3(p.x * r.x + p.z * r.y, p.y, -p.x * r.y + p.z * r.x);
        vec2 ti = cs(0.25);
        p = vec3(p.x, p.y * ti.x - p.z * ti.y, p.y * ti.y + p.z * ti.x);
    }
    float pr = 3.0 / (3.0 - p.z);   // perspective
    float near = label ? 1.0 : 0.6 + 0.4 * clamp(p.z / 0.7 * 0.5 + 0.5, 0.0, 1.0);

    gl_Position = vec4(p.xy * (label ? 1.0 : uSize * pr), 0.0, 1.0);
    gl_PointSize = uPoint;
    vec3 light = col * near * uGain * (label ? 1.0 : uSize * uSize) * 255.0;
    float r = fract(h1 * 7.13 + h2 * 3.71 + h3);       // this particle's own threshold
    vCol = (floor(light) + step(vec3(r), fract(light))) / 255.0;
}
