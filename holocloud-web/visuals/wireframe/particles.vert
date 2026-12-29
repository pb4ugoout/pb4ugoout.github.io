// Wireframe. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// Two nested solids, each doing Buckminster Fuller's "jitterbug": eight triangles, one on each
// face of an octahedron, joined corner to corner. Twisting them together morphs the solid through
// a continuous family, every line staying straight:
//   icosahedron -> cuboctahedron -> mirror icosahedron -> octahedron -> (twist back) ...
//   ... -> octahedron -> tetrahedron -> octahedron -> icosahedron
// It holds on each shape, then moves to the next. The smaller inner solid runs half a cycle out
// of step, mirrored so it twists the other way, and tumbles the other way, so two different
// shapes always interlock.
//
// The twist: with octant signs s, triangle s has corners s * (0, u, v) and its two cyclic shifts
// (v, 0, u) and (u, v, 0), with u^2 + v^2 - uv = 1 so the edges keep one length. u = 0 is the
// octahedron, u = v the cuboctahedron, u/v = 1/phi the icosahedron. The icosahedron has 6 more
// edges than the triangles: diagonals across the square gaps between them, which fade in as
// those gaps close to edge length.
//
// The fold: the octahedron is a tetrahedron with its corners cut back to the edge midpoints. Going
// to the tetrahedron, the four triangles in octants with an even number of minus signs grow into
// its faces while the other four shrink into its corners, all staying equilateral.
//
// Each particle sits at a fixed point on one of 36 line slots (24 triangle edges, 12 gap
// diagonals) of one of the two solids. Outer lines add to vW (red), inner lines to vI (blue), and
// particles right at a line's ends to vC (green), so tonemap.frag colours each separately.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
uniform float uSize;    // outer shape radius, as a fraction of the screen's
uniform float uInner;   // inner shape radius, as a fraction of the outer (0 = no inner shape)
uniform float uMorph;   // shape changes: 1 = about every 10 s, 0 = hold
uniform float uSpin;    // tumble speed
uniform float uThick;   // how far particles spread off the line
uniform float uMorphInner;  // the same three for the inner solid
uniform float uSpinInner;
uniform float uThickInner;
uniform float uDepth;   // how much dimmer the far side is
uniform float uCorner;  // how bright the corners are

varying float vW;
varying float vI;
varying float vC;

const float PERIOD = 1256.6370614359172;  // matches visual.txt
const float STEPS = 10.0;                 // held shapes round one cycle

// A cheap stand-in for sin() (within 2%): the Pi's GPU has no sine instruction.
float wv(float x) {
    float t = abs(fract(x * 0.15915494 - 0.25) - 0.5) * 2.0;
    return t * t * (6.0 - 4.0 * t) - 1.0;
}

// Unit axis k (any whole number; taken mod 3).
vec3 ax(float k) {
    k = mod(k + 0.5, 3.0);
    return k < 1.0 ? vec3(1.0, 0.0, 0.0) : (k < 2.0 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
}
float sg(float b) { return b < 0.5 ? -1.0 : 1.0; }

// Twist angle (radians) of each held shape round the cycle.
float key(float i) {
    i = mod(i, STEPS);
    if (i < 0.5) return 0.65904;   // icosahedron (37.76 deg)
    if (i < 1.5) return 1.04720;   // cuboctahedron (60)
    if (i < 2.5) return 1.43536;   // mirror icosahedron (82.24)
    if (i < 3.5) return 2.09440;   // octahedron (120)
    if (i < 4.5) return 1.43536;
    if (i < 5.5) return 1.04720;
    if (i < 6.5) return 0.65904;
    return 0.0;                    // octahedron (0); 8 is the tetrahedron, 9 octahedron again
}
float foldKey(float i) { i = mod(i, STEPS); return (i > 7.5 && i < 8.5) ? 1.0 : 0.0; }

// Triangle sgn's corner i: on the twist (u, v, scaled by r onto the unit sphere), moved toward
// its tetrahedron corner by fold.
vec3 corner(vec3 sgn, float i, float u, float v, float r, float fold) {
    vec3 j = sgn * (ax(i + 1.0) * u + ax(i + 2.0) * v) * r;
    vec3 T = sgn * (ax(i + 1.0) + ax(i + 2.0)) - ax(i) * (dot(sgn, ax(i + 1.0)) * dot(sgn, ax(i + 2.0)));
    return mix(j, T * 0.5773503, fold);
}

void main() {
    // Which solid: about 40% of particles make the inner one (all go to the outer without it).
    float inner = step(fract(aSeed.y * 13.7 + aSeed.z * 7.1), 0.4) * step(0.01, uInner);
    float share = uInner < 0.01 ? 1.0 : (inner > 0.5 ? 0.4 : 0.6);
    float morph = inner > 0.5 ? uMorphInner : uMorph;
    float spin = inner > 0.5 ? uSpinInner : uSpin;
    float thick = inner > 0.5 ? uThickInner : uThick;

    // Shape changes: a whole number per period, a multiple of STEPS so the cycle lines up too.
    float changes = STEPS * floor(12.4 * morph + 0.5);   // 124 per period at 1: every ~10 s
    float ph = uTime * changes / PERIOD + inner * 5.0;    // the inner solid: half a cycle on
    float seg = floor(ph);
    float p = smoothstep(0.5, 1.0, fract(ph));            // hold half the time, then move
    float th = mix(key(seg), key(seg + 1.0), p);
    float fold = mix(foldKey(seg), foldKey(seg + 1.0), p);
    float u = 1.1547005 * sin(th);                        // exact sin: the gap edges need it
    float v = 1.1547005 * sin(th + 1.0471976);
    float r = inversesqrt(u * u + v * v);

    float f = min(aSeed.x * 36.0, 35.9999);
    float slot = floor(f);
    float t = f - slot;
    vec3 a, b;
    float show;
    if (slot < 24.0) {
        // Triangle edge: corner k to corner k + 1 of the triangle in octant tri.
        float tri = floor(slot / 3.0), k = mod(slot, 3.0);
        vec3 sgn = vec3(sg(mod(tri, 2.0)), sg(mod(floor(tri * 0.5), 2.0)), sg(floor(tri * 0.25)));
        a = corner(sgn, k, u, v, r, fold);
        b = corner(sgn, k + 1.0, u, v, r, fold);
        // Near the octahedron (and in the tetrahedron) two triangles' edges lie on top of each
        // other: dim them so those lines aren't twice as bright. Shrinking triangles fade out.
        show = 0.5 + 0.5 * smoothstep(0.0, 0.35, min(abs(u), abs(v)) * r);
        if (sgn.x * sgn.y * sgn.z < 0.0) show *= 1.0 - fold;
    } else {
        // Gap diagonal across the square around axis ai, on side sa: one diagonal is 2u long,
        // the other 2v. Each shows only while about as long as an edge (sqrt 2).
        float g = slot - 24.0, sq = floor(g * 0.5), d = mod(g, 2.0);
        float ai = floor(sq * 0.5), sa = sg(mod(sq, 2.0));
        float h = d < 0.5 ? u : v;
        vec3 c = d < 0.5 ? ax(ai) * (v * sa) : ax(ai) * (u * sa);
        vec3 o = d < 0.5 ? ax(ai + 2.0) * u : ax(ai + 1.0) * v;
        a = (c - o) * r; b = (c + o) * r;
        show = (1.0 - smoothstep(0.02, 0.12, abs(h * 1.4142136 - 1.0))) * (1.0 - fold);
    }
    float scale = inner > 0.5 ? uInner : 1.0;
    vec3 q = mix(a, b, t);
    q.x *= 1.0 - 2.0 * inner;   // the inner solid is mirrored, so it twists the other way

    // Thickness: a small random offset around the line.
    q += (aSeed.yzw - 0.5) * (thick * 0.09 / scale);

    // Tumble: around Y, then X, each a whole number of turns per period. The inner one turns
    // the other way, a little faster, and (below) about a horizontal axis: reversing direction
    // alone doesn't show, because a see-through wireframe's spin can be read either way round.
    float dir = 1.0 - 2.0 * inner;
    float ay = dir * uTime * floor((70.0 + 21.0 * inner) * spin + 0.5) * 0.005;   // ~0.35 rad/s at 1
    float axn = dir * uTime * floor(43.0 * spin + 0.5) * 0.005;
    float c1 = wv(ay + 1.5707963), s1 = wv(ay);
    float c2 = wv(axn + 1.5707963), s2 = wv(axn);
    float x1 = q.x * c1 + q.z * s1;
    float z1 = -q.x * s1 + q.z * c1;
    float y1 = q.y * c2 - z1 * s2;
    float z2 = q.y * s2 + z1 * c2;
    float sz = uSize * scale;
    float pr = 3.0 / (3.0 - z2 * scale);  // perspective

    vec2 sp = vec2(x1, -y1);
    if (inner > 0.5) sp = vec2(-sp.y, sp.x);   // a quarter turn: its spin axis lies horizontal
    gl_Position = vec4(sp * sz * pr, 0.0, 1.0);
    gl_PointSize = uPoint;

    // Even brightness whatever the line's length, the solid's size and the thickness: the
    // particles of a slot spread along its line, so longer, bigger or thicker lines need each
    // particle to add more. The far side dims.
    float len = max(length(b - a), 0.02);
    float spread = 36.0 * len * sz * (1.0 + thick * 9.0 * uSize) / share;
    float depth = 1.0 - uDepth * 0.75 * (0.5 - 0.5 * clamp(z2, -1.0, 1.0));
    float w = uGain * 0.0077 * spread * depth * show;
    vW = w * (1.0 - inner);
    vI = w * inner;
    vC = w * uCorner * 6.0 * (1.0 - smoothstep(0.0, 0.035, min(t, 1.0 - t)));
}
