// BZ reaction. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// The Belousov-Zhabotinsky reaction in a petri dish. The chemistry runs in sim.frag on a grid
// that lasts from frame to frame (uState, and the step before in uStatePrev: blended by uSimFrac
// so the motion is smooth however slowly it steps). Each dot reads its spot of the grid and shows
// the catalyst, as you'd see it in the real dish: red-orange (ferroin) where it's reduced, blue
// (ferriin) where the passing wave has oxidised it, brightest and lifted a little at the peak.
//
// The dish is a level disc of dots in a sunflower spiral, seen from above at an angle and slowly
// turning. Particles: the dots (95%), each a small cluster of particles; the dish's rim (5%).
// vCol is light in real colours; points.frag adds it up and tonemap.frag exposes it. Each
// particle's light is rounded to a whole 1/255 step at random (up or down in proportion) so faint
// light can't vanish in the 8-bit image it adds up in.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
uniform sampler2D uState;       // the chemistry: u in red (high byte) and green, v in blue and alpha
uniform sampler2D uStatePrev;   // the step before
uniform float uSimFrac;          // how far on toward the next step
uniform float uTilt;
uniform float uSize;
uniform float uSpin;
uniform float uLift;
uniform float uDots;
uniform float uSpread;
uniform float uDish;
uniform vec3 uColorWave;
uniform vec3 uColorRest;
uniform vec3 uColorRim;

varying vec3 vCol;

const float TAU = 6.2831853;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float RD = 0.78;               // the dish's radius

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
void main() {
    float t = uTime;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);

    vec3 p;
    vec3 col;
    if (aSeed.w < 0.95) {
        // A dot: number i of the sunflower spiral.
        float n = floor(max(uDots, 100.0));
        float i = floor(aSeed.x * n);
        float r = sqrt((i + 0.5) / n) * RD;
        vec2 xz = cs(fract(i * 0.381966) * TAU) * r;

        // The chemistry at this spot: the dish fills the middle 92% of the grid.
        vec2 g = xz / RD * 0.46 + 0.5;
        vec4 st = mix(texture2D(uStatePrev, g), texture2D(uState, g), uSimFrac);
        float v = st.b + st.a / 256.0;              // the oxidised catalyst, 0 to about 0.12
        float rec = smoothstep(0.03, 0.08, v);      // how blue (the faint tail of the recovery barely shows, as in the real dish)
        float front = smoothstep(0.06, 0.1, v);     // the peak of the wave
        float edge = smoothstep(RD, RD * 0.92, r);

        float jit = 0.0035 * uSpread;
        p = vec3(xz.x, 0.035 * uLift * front, xz.y)
          + vec3(gauss(aSeed.y, aSeed.z), gauss(aSeed.z, h2), gauss(h2, h3)) * jit;
        col = (mix(uColorRest * 0.14 * uDish, uColorWave * 0.9, rec) + (uColorWave * 0.6 + vec3(0.3)) * front) * edge;
    } else {
        // The rim of the dish: a thin wall.
        vec2 xz = cs(aSeed.x * TAU) * RD * 1.03;
        p = vec3(xz.x, aSeed.y * 0.05, xz.y) + vec3(gauss(aSeed.z, h1), 0.0, gauss(h1, h2)) * 0.002;
        col = uColorRim * 0.15 * uDish * (1.0 - aSeed.y * 0.8);
    }

    // View: turn slowly about the vertical, then look down at uTilt degrees.
    vec2 sp = cs(t * q(0.04 * uSpin));
    p = vec3(p.x * sp.x + p.z * sp.y, p.y, -p.x * sp.y + p.z * sp.x);
    vec2 ti = cs(radians(uTilt));
    p = vec3(p.x, p.y * ti.x - p.z * ti.y, p.y * ti.y + p.z * ti.x);
    float pr = 3.0 / (3.0 - p.z);                     // perspective
    float near = 0.55 + 0.45 * clamp(p.z / RD * 0.5 + 0.5, 0.0, 1.0);   // dimmer far side

    gl_Position = vec4(p.xy * 1.1 * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    vec3 light = col * near * uGain * uSize * uSize * 255.0;
    float rr = fract(h1 * 7.13 + h2 * 3.71 + h3);      // this particle's own threshold
    vCol = (floor(light) + step(vec3(rr), fract(light))) / 255.0;
}
