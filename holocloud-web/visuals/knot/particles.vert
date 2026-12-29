// Torus knot. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// A (p,q) torus knot: a loop that winds p times round the axis of a donut while going q times
// through its hole (trefoil 2,3 and so on). Round it, a faint tube; on the tube's surface, three
// streams of light spiralling round it and flowing along the knot, each broken into comet-like
// packets with bright heads. Colour shifts from uColorA to uColorB and back round the loop, so
// the eye can follow the path over and under itself at the crossings.
//
// uKnot 0 cycles through the six knots, uHold seconds each, timed by uClock (local seconds since
// midnight) so the cycle doesn't jump when uTime wraps; for the last 4 seconds each knot morphs
// into the next (every point slides from where it is on one knot to the same place along the
// next). Otherwise it holds knot uKnot.
//
// Particles: the tube (40%) and the streams (60%). A longer knot spreads its particles thinner,
// so they're brightened to match. vCol is light in real colours; points.frag adds it up and
// tonemap.frag exposes it. Each particle's light is rounded to a whole 1/255 step at random (up
// or down in proportion) so faint light can't vanish in the 8-bit image it adds up in.
attribute vec4 aSeed;

uniform float uTime;
uniform float uClock;
uniform float uGain;
uniform float uPoint;
uniform float uKnot;
uniform float uHold;
uniform float uFlow;
uniform float uSpin;
uniform float uThick;
uniform float uSize;
uniform float uTube;
uniform float uStreams;
uniform float uTilt;
uniform float uSway;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorTube;

varying vec3 vCol;

const float TAU = 6.2831853;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float PERIOD = 1256.6370614;
const float R = 0.5;                 // the donut's radius
const float RK = 0.24;               // how far the knot swings either side of it
const float KNOTS = 6.0;
const float WRAPS = 5.0;             // turns each stream makes round the tube per lap
const float PACKETS = 5.0;           // packets per stream per lap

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

// Knot i's (p, q).
vec2 knotPQ(float i) {
    return i < 0.5 ? vec2(2.0, 3.0) : (i < 1.5 ? vec2(2.0, 5.0) : (i < 2.5 ? vec2(3.0, 4.0) :
           (i < 3.5 ? vec2(2.0, 7.0) : (i < 4.5 ? vec2(3.0, 5.0) : vec2(3.0, 7.0)))));
}
// The point s (0..1) of the way round knot pq.
vec3 knot(vec2 pq, float s) {
    vec2 a = cs(pq.x * s * TAU);
    vec2 b = cs(pq.y * s * TAU);
    return vec3(a * (R + RK * b.x), RK * b.y);
}
// The nearest point on the donut's core circle, for the knot's point s.
vec3 core(vec2 pq, float s) { return vec3(cs(pq.x * s * TAU) * R, 0.0); }
// Roughly how long knot pq is.
float knotLength(vec2 pq) { return TAU * sqrt(pq.x * pq.x * R * R + pq.y * pq.y * RK * RK); }

void main() {
    float t = uTime;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);

    // Which knot, and how far through its morph into the next.
    float pick = floor(uKnot + 0.5);
    float hold = max(uHold, 5.0);
    float idx = pick > 0.5 ? pick - 1.0 : mod(floor(uClock / hold), KNOTS);
    float f = pick > 0.5 ? 0.0 : fract(uClock / hold);
    float m = smoothstep(1.0 - 4.0 / hold, 1.0, f);
    vec2 pqA = knotPQ(idx);
    vec2 pqB = knotPQ(mod(idx + 1.0, KNOTS));
    float len = mix(knotLength(pqA), knotLength(pqB), m);

    // Where along the knot, and where round the tube.
    bool stream = aSeed.w >= 0.4;
    float s, ang, rad;
    float bright;
    if (stream) {
        float j = floor(h1 * 3.0);                       // which of the three streams
        float rate = floor(0.02 * uFlow * PERIOD + 0.5) / PERIOD;   // laps per second
        s = fract(aSeed.x + t * rate);
        ang = j * TAU / 3.0 + s * TAU * WRAPS;
        rad = 0.03 * uThick;
        // a packet: bright at its head (the leading end), fading back along its tail
        float u = fract(aSeed.x * PACKETS + j * 0.37);
        bright = (0.08 + 2.0 * exp(-(1.0 - u) * 9.0)) * uStreams;
    } else {
        s = aSeed.x;
        ang = aSeed.y * TAU;
        rad = 0.03 * uThick * (0.85 + 0.15 * aSeed.z);
        bright = 0.0;
    }
    vec3 c = mix(knot(pqA, s), knot(pqB, s), m);
    vec3 c2 = mix(knot(pqA, s + 0.001), knot(pqB, s + 0.001), m);
    vec3 tg = normalize(c2 - c);
    vec3 cr = mix(core(pqA, s), core(pqB, s), m) - c;    // toward the donut's core
    vec3 nm = normalize(cr - tg * dot(cr, tg));
    vec3 bn = cross(tg, nm);
    vec2 ra = cs(ang);
    vec3 p = c + (nm * ra.x + bn * ra.y) * rad
           + vec3(gauss(aSeed.z, h2), gauss(h2, h3), gauss(h3, aSeed.z)) * 0.0025;

    vec3 hue = mix(uColorA, uColorB, 0.5 - 0.5 * cs(s * TAU).x);
    float thin = len / knotLength(vec2(2.0, 3.0));          // longer knots: thinner, so brighter
    vec3 col = stream ? (hue * 0.15 + vec3(0.08 * bright * bright)) * bright
                      : uColorTube * 0.05 * uTube;
    col *= thin;

    // View: turn round its own axis, lean back, and rock gently.
    vec2 sp = cs(t * q(0.15 * uSpin));
    p = vec3(p.x * sp.x - p.y * sp.y, p.x * sp.y + p.y * sp.x, p.z);
    float lean = radians(uTilt) + 0.12 * uSway * wv(t * STEP * 3.0);
    vec2 ti = cs(-lean);
    p = vec3(p.x, p.y * ti.x - p.z * ti.y, p.y * ti.y + p.z * ti.x);
    vec2 ya = cs(0.3 * uSway * wv(t * STEP * 2.0 + 1.0));
    p = vec3(p.x * ya.x + p.z * ya.y, p.y, -p.x * ya.y + p.z * ya.x);
    float pr = 3.0 / (3.0 - p.z);   // perspective
    float near = 0.45 + 0.55 * clamp(p.z / (R + RK) * 0.5 + 0.5, 0.0, 1.0);   // dimmer far side

    gl_Position = vec4(p.xy * 1.05 * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    vec3 light = col * near * uGain * uSize * uSize * 255.0;
    float r = fract(h1 * 7.13 + h2 * 3.71 + h3);       // this particle's own threshold
    vCol = (floor(light) + step(vec3(r), fract(light))) / 255.0;
}
