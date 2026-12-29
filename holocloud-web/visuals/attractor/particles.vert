// Attractor. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// The particles come from seeds.bin (see make_seeds.py), not random numbers: aSeed.xyz is a point
// on the attractor uShape picks (inside the unit ball, its axis of symmetry up) and aSeed.w how
// far along the path it is, 0 to 1, by distance. Pulses of light run along the path: uPulses of
// them, spread evenly along it, each a bright head with a fading tail behind, all moving at the
// same speed through space whichever attractor it is.
//
// Channels for points.frag: vA = left side light, vB = right side light, vP = pulse light.
// Every speed is a whole number of turns per period, so the wrap is invisible.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
uniform float uShape;      // which attractor (the block of seeds.bin the renderer loaded)
uniform float uPathLen[5]; // each one's path length, from make_seeds.py
uniform float uPulses;
uniform float uFlow;
uniform float uTail;
uniform float uBright;
uniform float uTrail;
uniform float uSpin;
uniform float uTilt;
uniform float uSize;

varying float vA;
varying float vB;
varying float vP;

const float TAU = 6.2831853;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float PERIOD = 1256.6370614;   // uTime's period
const float SPEED = 2.2;             // pulse speed at uFlow 1, in shape units a second
const float TAIL = 1.0;              // tail length at uTail 1, in shape units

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

void main() {
    float t = uTime;
    vec3 p = aSeed.xyz;
    float s = aSeed.w;

    // Pulses: the phase runs 0..1 between one pulse and the next. A head moves along the path at
    // SPEED * uFlow; its speed is rounded to a whole number of passes per period.
    float len = uPathLen[int(clamp(uShape, 0.0, 4.0) + 0.5)];
    float n = floor(uPulses + 0.5);
    float rate = n * SPEED * uFlow / len;            // phase per second
    rate = floor(rate * PERIOD + 0.5) / PERIOD;
    float u = fract(t * rate - s * n);               // how far behind the nearest head this point is
    float tail = n * TAIL * uTail / len;             // tail length, in phase
    float pulse = n > 0.5 ? exp(-u / tail) * uBright : 0.0;

    // The faint path, coloured by side: left (x < 0) and right blend across the middle.
    float side = smoothstep(-0.25, 0.25, p.x);
    float base = 0.12 * uTrail;

    // View: turn about the vertical (z), lean toward the viewer.
    vec2 r = cs(t * q(0.07 * uSpin));
    vec3 v = vec3(p.x * r.x - p.y * r.y, p.z, p.x * r.y + p.y * r.x);
    vec2 ti = cs(radians(uTilt));
    v = vec3(v.x, v.y * ti.x - v.z * ti.y, v.y * ti.y + v.z * ti.x);
    float pr = 3.0 / (3.0 - v.z);
    float near = 0.65 + 0.35 * clamp(v.z * 0.5 + 0.5, 0.0, 1.0);   // dimmer far side

    gl_Position = vec4(v.xy * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    float g = uGain * near * uSize * uSize;
    vA = base * (1.0 - side) * g;
    vB = base * side * g;
    vP = pulse * 1.5 * g;
}
