// Clock. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// An analogue clock built in three layers along the line of sight (z): the hour marks and hour
// hand at the back, the minute hand in the middle, the seconds ring and its comet in front, with
// a glowing axle through the hub joining them. The time comes from uClock (local seconds since
// midnight), so the hands are always right; uTime only drives the flowing light and the sway.
//
// Particles (by aSeed.w): the hub and axle, 12 hour marks, 60 minute ticks (on the seconds ring,
// lit as the comet passes), the hour hand, the minute hand, the faint seconds ring, the comet,
// the ripple (a ring each minute, a sphere on the hour) and the rim.
// vCol is light in real colours; points.frag adds it up and tonemap.frag exposes it.
// Every speed is a whole multiple of STEP, one turn per period, so the wrap is invisible.
attribute vec4 aSeed;

uniform float uTime;
uniform float uClock;    // local time of day, seconds since midnight
uniform float uGain;
uniform float uPoint;
uniform vec3 uColorHour;
uniform vec3 uColorMinute;
uniform vec3 uColorSecond;
uniform vec3 uColorDial;
uniform float uDepth;
uniform float uSway;
uniform float uSize;
uniform float uTilt;
uniform float uFlow;
uniform float uTail;
uniform float uRipple;
uniform float uMarks;

varying vec3 vCol;

const float TAU = 6.2831853;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float PERIOD = 1256.6370614;
const float R_MARK = 0.74;           // hour marks
const float R_TICK = 0.84;           // minute ticks and the seconds ring
const float R_RIM = 0.92;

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
// The direction of a clock angle: 0 is 12 o'clock, increasing clockwise.
vec2 dial(float a) { vec2 c = cs(a); return vec2(c.y, c.x); }
// Light streaming outward along a hand: bands at fraction f along it.
float flow(float f, float t) {
    float rate = floor(0.6 * uFlow * PERIOD + 0.5) / PERIOD;
    float b = fract(f * 2.5 - t * rate);
    return 0.45 + 0.9 * b * b * b;
}

void main() {
    float t = uTime;
    float k = aSeed.w;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);
    vec3 jit = vec3(gauss(aSeed.z, h2), gauss(h2, h3), gauss(h3, aSeed.z));

    float zb = -0.22 * uDepth, zf = 0.22 * uDepth;   // back and front layers
    float sec = mod(uClock, 60.0);
    float aSec = sec / 60.0 * TAU;
    float aMin = mod(uClock / 60.0, 60.0) / 60.0 * TAU;
    float aHour = mod(uClock / 3600.0, 12.0) / 12.0 * TAU;

    vec3 p;
    vec3 col;
    if (k < 0.06) {
        // The hub: a glowing core and an axle from the back layer to the front.
        if (k < 0.03) {
            p = jit * 0.018;
            col = mix(uColorDial, vec3(1.0), 0.6) * 0.1;
        } else {
            p = vec3(0.0, 0.0, mix(zb - 0.04, zf + 0.04, aSeed.y)) + jit * 0.004;
            col = uColorDial * 0.05;
        }
    } else if (k < 0.16) {
        // Hour marks at the back: 12 small balls, the quarters bigger, 12 o'clock doubled.
        float i = floor(aSeed.x * 12.0);
        float quarter = step(fract(i / 3.0), 0.01);
        vec2 d = dial(i / 12.0 * TAU);
        vec2 c = d * R_MARK;
        if (i < 0.5) c += vec2(d.y, -d.x) * 0.035 * (h1 < 0.5 ? -1.0 : 1.0);   // the pair at 12
        p = vec3(c, zb) + jit * mix(0.009, 0.015, quarter);
        // the mark the hour hand is nearest glows brighter
        float near = cos(i / 12.0 * TAU - aHour);
        col = uColorHour * (0.05 + 0.04 * quarter) * (1.0 + 1.5 * smoothstep(0.9, 1.0, near)) * uMarks;
    } else if (k < 0.22) {
        // Minute ticks in front, on the seconds ring: each lights as the comet passes, then fades.
        float i = floor(aSeed.x * 60.0);
        float a = i / 60.0 * TAU;
        p = vec3(dial(a) * R_TICK, zf) + jit * 0.006;
        float since = mod(sec - i, 60.0);              // seconds since the comet passed it
        float lit = exp(-since / (2.5 * uTail));
        col = mix(uColorDial * 0.05 * uMarks, uColorSecond * 0.12, lit) * (1.0 + step(fract(i / 5.0), 0.01));
    } else if (k < 0.36) {
        // The hour hand, at the back: short and broad, light streaming outward.
        float f = aSeed.x;
        vec2 d = dial(aHour);
        float len = 0.5;
        vec2 c = d * mix(-0.07, len, f) + vec2(d.y, -d.x) * gauss(aSeed.y, aSeed.z) * 0.016 * (1.1 - f * 0.7);
        p = vec3(c, zb * 0.95) + jit * 0.003;
        col = uColorHour * 0.05 * flow(f, t);
    } else if (k < 0.54) {
        // The minute hand, in the middle: long and slender.
        float f = aSeed.x;
        vec2 d = dial(aMin);
        float len = 0.76;
        vec2 c = d * mix(-0.09, len, f) + vec2(d.y, -d.x) * gauss(aSeed.y, aSeed.z) * 0.01 * (1.1 - f * 0.8);
        p = vec3(c, 0.0) + jit * 0.003;
        col = uColorMinute * 0.05 * flow(f, t + 0.7);
    } else if (k < 0.60) {
        // The seconds ring, faint, in front.
        p = vec3(dial(aSeed.x * TAU) * R_TICK, zf) + jit * 0.004;
        col = uColorSecond * 0.012;
    } else if (k < 0.72) {
        // The seconds comet: a bright head on the ring with a tail sweeping behind it.
        float back = -log(1.0 - 0.995 * aSeed.x) * 0.25 * uTail;   // radians behind the head
        float a = aSec - back;
        p = vec3(dial(a) * R_TICK, zf) + jit * (0.006 + 0.01 * exp(-back * 12.0));
        col = uColorSecond * 0.11 * (0.4 + 0.6 * exp(-back * 3.0)) + vec3(0.12 * exp(-back * 40.0));
    } else if (k < 0.84) {
        // The ripple: each minute a ring spreads out through the middle layer for 3 seconds; on
        // the hour, a sphere swells out through all three layers instead, for 5.
        float hourly = step(mod(uClock, 3600.0), 6.0);
        float age = hourly > 0.5 ? mod(uClock, 3600.0) / 5.0 : sec / 3.0;   // 0..1 while it shows
        float r = 0.08 + 0.9 * sqrt(clamp(age, 0.0, 1.0));
        float fade = (1.0 - smoothstep(0.6, 1.0, age)) * step(age, 1.0);
        if (hourly > 0.5) {
            float z = 2.0 * aSeed.x - 1.0;
            vec2 e = cs(aSeed.y * TAU);
            p = vec3(e * sqrt(1.0 - z * z), z) * r + jit * 0.004;
            col = mix(uColorHour, uColorMinute, aSeed.y) * 0.16 * fade * uRipple;
        } else {
            p = vec3(dial(aSeed.x * TAU) * r, 0.0) + jit * 0.005;
            col = uColorMinute * 0.06 * fade * uRipple;
        }
    } else {
        // The rim, at the back, beyond the hour marks.
        p = vec3(dial(aSeed.x * TAU) * R_RIM, zb) + jit * 0.004;
        col = uColorDial * 0.022 * uMarks;
    }

    // View: sway side to side and nod, so the layers slide past each other, then lean.
    vec2 ya = cs(0.5 * uSway * wv(t * STEP * 4.0));
    p = vec3(p.x * ya.x + p.z * ya.y, p.y, -p.x * ya.y + p.z * ya.x);
    vec2 ti = cs(radians(uTilt) + 0.2 * uSway * wv(t * STEP * 3.0 + 2.0));
    p = vec3(p.x, p.y * ti.x - p.z * ti.y, p.y * ti.y + p.z * ti.x);
    float pr = 3.0 / (3.0 - p.z);   // perspective

    gl_Position = vec4(p.xy * 0.95 * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    vCol = col * uGain * uSize * uSize;
}
