// Armillary. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// Up to 4 rings nested like a gimbal. Each ring lies in its own frame's x-y plane and turns about
// an axis in that plane: ring 0 (the outermost) about its frame's x axis, ring 1 about y, ring 2
// about x, and so on, each inside the frame of the ring around it. Ring k turns uTurnsK times per
// beat of a shared base speed, so whenever the base angle passes a multiple of pi, every ring is
// back in its parent's plane and they all line up flat together.
//
// Particles: a glowing ball at the centre (5%), the axles each ring pivots on (7%), and the rings
// (the rest), with streaks of light sliding round each ring, alternate rings in opposite
// directions. vCol is light in real colours; points.frag adds it up and tonemap.frag exposes it.
// Every speed is a whole multiple of STEP, one turn per period, so the wrap is invisible.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uColor4;
uniform vec3 uColorCore;
uniform float uTurns1;
uniform float uTurns2;
uniform float uTurns3;
uniform float uTurns4;
uniform float uRings;
uniform float uSpeed;
uniform float uStreaks;
uniform float uStreakSpeed;
uniform float uTail;
uniform float uThick;
uniform float uSize;
uniform float uTilt;
uniform float uCore;

varying vec3 vCol;

const float TAU = 6.2831853;
const float PI = 3.1415927;
const float STEP = 0.005;   // rad/s: one turn per period (400 pi seconds)

// A cheap stand-in for sin() (within 2%): the Pi's GPU has no sine instruction.
float wv(float x) {
    float t = abs(fract(x * 0.15915494 - 0.25) - 0.5) * 2.0;
    return t * t * (6.0 - 4.0 * t) - 1.0;
}
// (cos a, sin a), normalised so it stays exactly on the unit circle.
vec2 cs(float a) {
    vec2 v = vec2(wv(a + 1.5707963), wv(a));
    return v * inversesqrt(dot(v, v));
}
float q(float w) { return floor(w / STEP + 0.5) * STEP; }
float gauss(float u, float v) { return sqrt(-2.0 * log(1.0 - 0.999 * u)) * wv(v * TAU); }

float radius(float i) { return 0.82 - 0.15 * i; }
float turns(float i) {
    float n = i < 0.5 ? uTurns1 : (i < 1.5 ? uTurns2 : (i < 2.5 ? uTurns3 : uTurns4));
    return floor(n + 0.5);
}
vec3 colour(float i) {
    return i < 0.5 ? uColor1 : (i < 1.5 ? uColor2 : (i < 2.5 ? uColor3 : uColor4));
}
// Turns v by angle a about the x axis (j even) or the y axis (j odd).
vec3 turn(vec3 v, float j, float a) {
    vec2 c = cs(a);
    if (fract(j * 0.5) < 0.25) return vec3(v.x, v.y * c.x - v.z * c.y, v.y * c.y + v.z * c.x);
    return vec3(v.x * c.x + v.z * c.y, v.y, -v.x * c.y + v.z * c.x);
}

void main() {
    float t = uTime;
    float k = aSeed.w;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);
    float n = clamp(floor(uRings + 0.5), 1.0, 4.0);
    float beat = q(0.04 * uSpeed);   // the base angle's speed: all line up every pi / beat seconds

    vec3 v;                  // in the ring's own frame
    vec3 col;
    float ring = floor(aSeed.x * n);
    if (k < 0.05) {
        // The glowing ball at the centre.
        float rr = abs(gauss(aSeed.x, aSeed.y)) * 0.03;
        float z = 2.0 * aSeed.z - 1.0;
        vec2 e = cs(h1 * TAU);
        v = vec3(e * sqrt(1.0 - z * z), z) * rr;
        col = uColorCore * 0.2 * uCore;
        ring = -1.0;         // not turned
    } else if (k < 0.12) {
        // The axle the ring pivots on: from the ring out to the ring around it, on both sides.
        float r0 = radius(ring), r1 = ring < 0.5 ? 0.95 : radius(ring - 1.0);
        float d = mix(r0, r1, aSeed.y) * (h2 < 0.5 ? -1.0 : 1.0);
        v = fract(ring * 0.5) < 0.25 ? vec3(d, 0.0, 0.0) : vec3(0.0, d, 0.0);
        v += vec3(gauss(h1, h3), gauss(h3, h1), gauss(aSeed.z, h2)) * 0.002;
        col = mix(colour(ring), vec3(1.0), 0.3) * 0.08;
    } else {
        // A ring: a thin tube round the circle, with streaks sliding round it.
        float r = radius(ring);
        float th = aSeed.y * TAU;
        float w = 0.004 * uThick;
        float rr = r + gauss(aSeed.z, h1) * w;
        v = vec3(cos(th) * rr, sin(th) * rr, gauss(h2, h3) * w);
        // Two streaks per ring; dir alternates ring to ring.
        float dir = fract(ring * 0.5) < 0.25 ? 1.0 : -1.0;
        float head = dir * t * q(0.35 * uStreakSpeed * (1.0 + 0.2 * ring)) + ring * 1.3;
        float behind = fract(dir * (head - th) / PI) * PI * r;   // arc length behind the nearer head
        float s = exp(-behind / (0.18 * uTail)) * uStreaks;
        float base = 0.07 * r;    // longer rings get more light per point, so all look as bright
        col = colour(ring) * base * (1.0 + 6.0 * s) + vec3(base * 10.0 * s * s * s);
    }

    // Turn through the gimbal: the ring's own turn, then each ring around it, outermost last.
    for (int j = 3; j >= 0; j--) {
        float fj = float(j);
        if (fj <= ring) v = turn(v, fj, turns(fj) * beat * t);
    }
    // Stand it upright (the outer ring's axis vertical) and lean it toward the viewer.
    v = vec3(-v.y, v.x, v.z);
    vec2 ti = cs(radians(uTilt));
    v = vec3(v.x, v.y * ti.x - v.z * ti.y, v.y * ti.y + v.z * ti.x);
    float pr = 3.0 / (3.0 - v.z);   // perspective
    float near = 0.6 + 0.4 * clamp(v.z / 0.82 * 0.5 + 0.5, 0.0, 1.0);   // dimmer far side

    gl_Position = vec4(v.xy * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint;
    vCol = col * near * uGain * uSize * uSize;
}
