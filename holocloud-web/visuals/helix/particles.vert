// DNA helix. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// A vertical double helix. Each strand winds round the y axis, its angle growing with height.
// The second strand runs uGroove * 180 degrees round from the first (real DNA's strands sit about
// 140 degrees apart, which makes the wide and narrow grooves). Between them, about 10 base-pair
// rungs per twist: straight chords from one strand to the other, each half coloured by its base,
// pairs always A with T or G with C. The whole thing turns, tips toward the viewer and rocks, and
// fades out at the top and bottom. A soft glow travels up the strands.
//
// Particles: the two strands (55%), thin tubes; and the rungs (45%).
// vCol is light in real colours; points.frag adds it up and tonemap.frag exposes it.
// Every speed is a whole multiple of STEP, one turn per period, so the wrap is invisible.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
uniform vec3 uColorStrand;
uniform vec3 uColorA;
uniform vec3 uColorT;
uniform vec3 uColorG;
uniform vec3 uColorC;
uniform float uSpin;
uniform float uTurns;
uniform float uWidth;
uniform float uSize;
uniform float uGroove;
uniform float uRungs;
uniform float uPulse;
uniform float uTilt;
uniform float uSway;

varying vec3 vCol;

const float TAU = 6.2831853;
const float PI = 3.1415927;
const float STEP = 0.005;            // rad/s: one turn per period (400 pi seconds)
const float PERIOD = 1256.6370614;
const float H = 2.3;                 // height drawn, top to bottom
const float PER_TURN = 10.5;         // base pairs per twist, as in real DNA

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
    float R = 0.3 * uWidth;
    float twist = TAU * uTurns / H;           // radians per unit of height
    float spin = t * q(0.25 * uSpin);
    float off = PI * clamp(uGroove, 0.0, 1.0);  // the second strand's offset round the helix

    vec3 p;
    vec3 col;
    float y;
    if (aSeed.w < 0.55) {
        // A strand: a thin tube round its helix.
        float second = step(0.5, h1);
        y = (aSeed.x - 0.5) * H;
        float a = y * twist + spin + second * off;
        vec2 e = cs(a);
        float w = 0.012;
        p = vec3(e.x * R, y, e.y * R) + vec3(gauss(aSeed.y, aSeed.z), gauss(aSeed.z, h2), gauss(h2, h3)) * w;
        // The glow: bands travelling up, a whole number of passes per period.
        float rate = floor(0.1 * PERIOD + 0.5) / PERIOD;
        float g = fract(y / H * 1.5 - t * rate);
        float glow = exp(-(g - 0.5) * (g - 0.5) * 60.0) * uPulse;
        col = uColorStrand * (0.05 + 0.1 * glow) + vec3(0.05 * glow * glow);
    } else {
        // A rung: base pair number i, a chord from strand 1 to strand 2 at its height.
        float n = max(floor(uTurns * PER_TURN + 0.5), 1.0);   // rungs drawn
        float i = floor(aSeed.x * n);
        y = ((i + 0.5) / n - 0.5) * H;
        float a = y * twist + spin;
        vec2 m = mix(cs(a), cs(a + off), aSeed.y) * R;
        float f = aSeed.y;                    // 0 at strand 1, 1 at strand 2
        p = vec3(m.x, y, m.y) + vec3(gauss(aSeed.z, h2), gauss(h2, h3), gauss(h3, aSeed.z)) * 0.006;
        // The pair: A-T or G-C, either way round, picked per rung.
        float r = fract(sin(i * 12.9898 + 4.1) * 43758.5453);
        vec3 c1 = r < 0.5 ? uColorA : uColorG;
        vec3 c2 = r < 0.5 ? uColorT : uColorC;
        if (fract(r * 7.0) < 0.5) { vec3 c = c1; c1 = c2; c2 = c; }
        float half2 = step(0.5, f);
        col = mix(c1, c2, half2) * 0.06 * uRungs * (0.4 + 0.6 * smoothstep(0.0, 0.08, abs(f - 0.5)));
    }
    // Fade out toward the top and bottom.
    col *= smoothstep(0.5 * H, 0.32 * H, abs(y));

    // View: tip the top toward the viewer, and rock gently.
    float lean = radians(uTilt) + 0.1 * uSway * wv(t * STEP * 3.0);
    vec2 ti = cs(lean);
    p = vec3(p.x, p.y * ti.x - p.z * ti.y, p.y * ti.y + p.z * ti.x);
    vec2 ya = cs(0.3 * uSway * wv(t * STEP * 2.0 + 1.0));
    p = vec3(p.x * ya.x + p.z * ya.y, p.y, -p.x * ya.y + p.z * ya.x);
    float pr = 3.0 / (3.0 - p.z);   // perspective
    float near = 0.55 + 0.45 * clamp(p.z / R * 0.5 + 0.5, 0.0, 1.0);   // dimmer far side

    gl_Position = vec4(p.xy * 0.82 * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    vCol = col * near * uGain * uSize * uSize;
}
