// Ripples. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// A level disc of dots, laid out in a sunflower spiral so they're evenly spaced, seen from above
// at an angle and slowly turning. Raindrops fall onto it at random spots, uRain a second; each
// one sends out a ring of ripples that spreads, crosses the others and fades. A dot's height is
// the sum of every recent drop's ripple there, and its colour runs from uColorWater (still) to
// uColorCrest (on a crest). The drops are timed by uClock (local seconds since midnight), so they
// don't jump when uTime wraps; only the last DROPS drops are summed (it's the costly part).
//
// Particles: the dots (93%), each a small cluster of particles; the falling drops (7%), each a
// short streak. vCol is light in real colours; points.frag adds it up and tonemap.frag exposes
// it. Each particle's light is rounded to a whole 1/255 step at random (up or down in proportion)
// so faint light can't vanish in the 8-bit image it adds up in.
attribute vec4 aSeed;

uniform float uTime;
uniform float uClock;
uniform float uGain;
uniform float uPoint;
uniform float uRain;
uniform float uHeight;
uniform float uWave;
uniform float uTilt;
uniform float uSpin;
uniform float uSize;
uniform float uDots;
uniform float uSpread;
uniform float uDrops;
uniform vec3 uColorWater;
uniform vec3 uColorCrest;
uniform vec3 uColorDrop;

varying vec3 vCol;

const float TAU = 6.2831853;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float RD = 0.78;               // the disc's radius
const int DROPS = 6;                 // recent drops whose ripples are summed (the oldest fades out)
const float FALL = 0.7;              // seconds a drop takes to fall
const float DROP_H = 0.9;            // how high above the disc it starts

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
// A random number from 0 to 1 for drop k (and stream s), the same every frame.
float hash(float k, float s) {
    float x = fract((k + s * 17.0) * 0.1031);
    x *= x + 33.33;
    x *= x + x;
    return fract(x);
}
// Drop k: where it lands (on the disc) and when (uClock seconds).
vec2 dropSpot(float k) {
    return cs(hash(k, 1.0) * TAU) * sqrt(hash(k, 2.0)) * RD * 0.85;
}
float dropTime(float k, float rate) { return (k + 0.8 * hash(k, 3.0)) / rate; }

void main() {
    float t = uTime;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);
    float rate = max(uRain, 0.05);
    float now = mod(uClock, 86400.0);
    float slot = floor(now * rate);        // the newest drop that may have started falling
    float speed = 0.22 * uWave;            // how fast rings spread
    float wl = 0.075;                      // ripple wavelength
    float amp = 0.06 * uHeight;

    vec3 p;
    vec3 col;
    if (aSeed.w < 0.93) {
        // A dot: number i of the sunflower spiral.
        float n = floor(max(uDots, 100.0));
        float i = floor(aSeed.x * n);
        float r = sqrt((i + 0.5) / n) * RD;
        vec2 xz = cs(fract(i * 0.381966) * TAU) * r;
        // Sum the ripples from the last DROPS drops.
        float hgt = 0.0;
        for (int j = 0; j < DROPS; j++) {
            float k = slot - float(j);
            float age = now - dropTime(k, rate) - FALL;
            float d = length(xz - dropSpot(k));
            float x = d - speed * age;                               // ahead of (+) or behind the ring
            // a packet of a few rings, fading with age; the oldest drop fades out before it's dropped
            float env = exp(-x * x * 40.0 - age * 0.45) * step(0.0, age)
                      * clamp(float(DROPS) - (now * rate - k), 0.0, 1.0);
            hgt += amp * env * wv(x / wl * TAU) / (1.0 + 4.0 * d);
        }
        float jit = 0.0035 * uSpread;
        p = vec3(xz.x, hgt, xz.y) + vec3(gauss(aSeed.y, aSeed.z), gauss(aSeed.z, h2), gauss(h2, h3)) * jit;
        float crest = clamp(hgt / max(amp, 0.001) * 4.0, -1.0, 1.0);
        col = mix(uColorWater * 0.4, uColorCrest * 1.6, clamp(crest, 0.0, 1.0)) * (1.0 + 0.6 * crest);
        col *= 0.16 * smoothstep(RD, RD * 0.9, r);       // fade the rim
    } else {
        // A falling drop: the newest few, each a short streak above its landing spot.
        float j = floor(h1 * 3.0);
        float k = slot - j;
        float age = now - dropTime(k, rate);              // 0 .. FALL while falling
        float f = clamp(age / FALL, 0.0, 1.0);
        float y = DROP_H * (1.0 - f * f);                 // speeding up as it falls
        float tail = aSeed.x * 0.06 * (0.3 + f);          // streak, longer as it speeds up
        vec2 xz = dropSpot(k);
        p = vec3(xz.x, y + tail, xz.y) + vec3(gauss(aSeed.y, aSeed.z), 0.0, gauss(aSeed.z, h2)) * 0.003;
        float on = step(0.0, age) * step(age, FALL);
        col = uColorDrop * 0.12 * uDrops * on * (1.0 - aSeed.x) * smoothstep(0.0, 0.1, f);
    }

    // View: turn slowly about the vertical, then look down at uTilt degrees.
    vec2 sp = cs(t * q(0.05 * uSpin));
    p = vec3(p.x * sp.x + p.z * sp.y, p.y, -p.x * sp.y + p.z * sp.x);
    vec2 ti = cs(radians(uTilt));
    p = vec3(p.x, p.y * ti.x - p.z * ti.y, p.y * ti.y + p.z * ti.x);
    p.y -= 0.12;                                      // sit a little low, leaving room for the drops
    float pr = 3.0 / (3.0 - p.z);                     // perspective
    float near = 0.5 + 0.5 * clamp(p.z / RD * 0.5 + 0.5, 0.0, 1.0);   // dimmer far side

    gl_Position = vec4(p.xy * 1.1 * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    vec3 light = col * near * uGain * uSize * uSize * 255.0;
    float rr = fract(h1 * 7.13 + h2 * 3.71 + h3);      // this particle's own threshold
    vCol = (floor(light) + step(vec3(rr), fract(light))) / 255.0;
}
