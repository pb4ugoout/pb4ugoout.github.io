// BZ reaction: one step of the chemistry, on a SIZE x SIZE grid holding a round dish.
//
// The Oregonator (Field and Noyes, 1974): the BZ reaction's own mechanism boiled down, here in
// Tyson and Fife's two-variable form, the usual one for its waves:
//   u, bromous acid, HBrO2 (the activator, which makes more of itself):
//       du/dt = (u - u^2 - f v (u - q) / (u + q)) / eps + lap(u)
//   v, the oxidised catalyst (ferriin: the blue you see; the dish is red-orange ferroin where
//     it's reduced):
//       dv/dt = u - v + dv lap(v)
// (bromide, the inhibitor, is folded into the f v term). With f above about 2.4 the dish is
// excitable, as an unstirred dish is: it rests until a spot is set off, then the spot flares,
// oxidising the catalyst, and sets off its neighbours, so a ring spreads outward; behind it the
// catalyst slowly reduces back to orange, and until it has, it can't fire again, so rings that
// meet wipe each other out.
//
// The q term makes the equations stiff, so u's reaction is solved implicitly (a few Newton steps
// per step) while diffusion is stepped explicitly. Where spots fire is worked out once a step in
// a one-pixel pre-pass (uPass 1), and the step proper reads it as uEvent: on the Pi's GPU every
// cell pays for any code it has, even behind a condition, so per-cell spot checks made it stutter.
//
// Spots are set off at random (a dot of dust or a bubble in the real dish), and pacemaker sites
// fire again and again, sending out sets of rings (the dish's target patterns); every 5 minutes a
// new set of pacemakers takes over. Unlike a real dish it never runs out: it carries on for as long as it plays.
//
// u and v each need more than 8 bits, so each is spread over two channels: u in red (high byte)
// and green (low), v in blue and alpha.
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uState;
uniform sampler2D uEvent;   // the pre-pass's answer: where a spot fires this step, if one does
uniform float uPass;        // 1 in the one-pixel pre-pass, 0 in the step proper
uniform float uSimSize;
uniform float uStep;
uniform float uClock;
uniform float uRate;
uniform float uSpots;
uniform float uExcite;
uniform float uEps;         // the Oregonator's eps: how much faster u reacts than v
uniform float uQ;           // its q (a ratio of rate constants)
uniform float uF;           // its f (stoichiometry) at Excitability 1: lower is more excitable
uniform float uDv;          // how fast the catalyst diffuses, against HBrO2
uniform float uH;           // grid spacing, in the model's units: larger gives thinner rings
                            // (up to 0.4: much coarser and the fronts are too few cells to spread)
varying vec2 vUV;

const float DISH = 0.46;     // the dish's radius, as a fraction of the grid
const float KICK = 6.0;      // radius of a spot that's set off, in grid cells (smaller ones fizzle out)
const int PACERS = 16;       // pacemakers at a time
const float PMIN = 5.0;      // their periods: PMIN to PMIN + PSPAN seconds
const float PSPAN = 7.0;     // (fast enough for each to hold its own patch of the dish)

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
float unpack(vec2 hl) { return (hl.x * 255.0 * 256.0 + hl.y * 255.0) / 65535.0; }
vec2 pack(float x) {
    float n = floor(clamp(x, 0.0, 1.0) * 65535.0 + 0.5);
    float hi = floor(n / 256.0);
    return vec2(hi, n - hi * 256.0) / 255.0;
}
vec2 uv(vec4 s) { return vec2(unpack(s.rg), unpack(s.ba)); }
// The neighbour at offset o from c, or s (this spot's own state) if it's beyond the dish's wall.
vec2 nb(vec2 c, vec2 o, vec2 s) {
    vec2 at = c + o - 0.5;
    return dot(at, at) < DISH * DISH ? uv(texture2D(uState, at + 0.5)) : s;
}
// Is the dish fully at rest round cell position at: at the centre, at 8 points round the edge of
// the spot that would fire, and at 8 more points well outside it? A spot set off where any of
// it is still recovering from an earlier wave fires only in part, and the ring starts broken (a
// wedge), whose open ends could curl into spirals. rest is the resting level of u and v.
bool calm(vec2 at, vec2 px, float rest) {
    float m = 0.0;
    for (int i = 0; i < 17; i++) {
        float a = float(i) * 0.7853982;                       // 8 directions
        float r = i == 0 ? 0.0 : (i < 9 ? KICK + 1.0 : 18.0);
        vec2 q = uv(texture2D(uState, (at + vec2(cos(a), sin(a)) * r + 0.5) * px));
        m = max(m, max(q.x, q.y) - rest);
    }
    return m < 0.004;
}

// The pre-pass: whether a spot fires this step, and where (as a fraction of the grid, packed
// into red-green for x and blue-alpha for y; all zero for none). Spots set off only where the
// dish all round is at rest, so every ring is whole (a ring started on a half-recovered patch
// would break and curl into a spiral). Steps come in slots of K: in each slot there are 3 chances
// of a random spot (uSpots a minute in all), and each pacemaker may fire; they take turns, one
// per step.
vec4 event(vec2 px, float rest) {
    float K = 20.0;
    float slot = floor(uStep / K);
    float turn = uStep - slot * K;                   // whose turn this step is: 0 to K - 1
    bool fire = false;
    vec2 hit = vec2(0.0);
    if (turn < 3.0) {
        // a random spot, anywhere in the dish, right up to the wall (as in a real dish, where the
        // meniscus and scratches in the glass set many off); one by the wall fires only on the
        // dish's side, and its ring grows away from the glass
        float p = uSpots / 60.0 * K / max(uRate, 0.5) / 3.0;
        vec2 sd = vec2(slot * 7.31 + turn * 1.77, turn * 5.3);
        float a = hash(sd + 11.7) * 6.2831853, r = sqrt(hash(sd + 23.9)) * DISH;
        hit = 0.5 * uSimSize + vec2(cos(a), sin(a)) * r * uSimSize;
        fire = hash(sd) < p;
    } else if (turn < 3.0 + float(PACERS)) {
        // a pacemaker (a speck of dust or a scratch that sets off ring after ring, making the
        // dish's target patterns): PACERS at a time, each firing every 5 to 12 seconds, or as soon
        // after as the dish round it has recovered; a new set every 5 minutes (era), three in four
        // of them taking part
        float i = turn - 3.0;
        float eraSlots = floor(300.0 * max(uRate, 0.5) / K);
        float era = floor(slot / eraSlots);
        float inEra = slot - era * eraSlots;
        vec2 ps = vec2(i * 5.7 + 1.3, era * 9.1 + 2.2);
        float period = floor((PMIN + PSPAN * hash(ps + 7.7)) * max(uRate, 0.5) / K + 0.5);
        float start = floor(hash(ps + 9.9) * period);
        float a = hash(ps) * 6.2831853, r = sqrt(hash(ps + 3.3)) * DISH * 0.95;
        hit = 0.5 * uSimSize + vec2(cos(a), sin(a)) * r * uSimSize;
        fire = mod(inEra - start, period) < 0.5 && inEra >= start && hash(ps + 4.4) < 0.75;
    }
    if (!fire || !calm(hit, px, rest)) return vec4(0.0);
    return vec4(pack(hit.x / uSimSize), pack(hit.y / uSimSize));
}

void main() {
    vec2 cell = floor(vUV * uSimSize);
    vec2 px = 1.0 / vec2(uSimSize);
    vec2 c = (cell + 0.5) * px;
    // Excitability 0.7 to 2 gives f 2.43 to 2.3: below about 2.22 (at eps 0.1) the dish would
    // oscillate by itself, and above about 2.45 the thin waves no longer spread
    float f = max(uF - 0.1 * (uExcite - 1.0), 2.28);
    // the resting levels (where u's reaction balances, with v = u)
    float bq = 1.0 - uQ - f;
    float rest = 0.5 * (bq + sqrt(bq * bq + 4.0 * uQ * (1.0 + f)));
    if (uPass > 0.5) {                               // the one-pixel pre-pass
        gl_FragColor = event(px, rest);
        return;
    }
    vec2 dc = c - 0.5;
    bool inside = dot(dc, dc) < DISH * DISH;
    if (uStep < 0.5 || !inside) {                    // starting out (or outside the dish): at rest
        gl_FragColor = vec4(pack(rest), pack(rest));
        return;
    }

    vec2 s = uv(texture2D(uState, c));
    // the 9-point Laplacian (rounder rings than the 5-point one), with the dish's wall sealed:
    // a neighbour beyond it counts as this spot itself, so nothing flows through (otherwise the
    // catalyst leaks out at the rim, the rim loses its inhibitor and fires by itself)
    vec2 n4 = nb(c, vec2(px.x, 0.0), s) + nb(c, vec2(-px.x, 0.0), s)
            + nb(c, vec2(0.0, px.y), s) + nb(c, vec2(0.0, -px.y), s);
    vec2 nd = nb(c, px, s) + nb(c, -px, s) + nb(c, vec2(px.x, -px.y), s) + nb(c, vec2(-px.x, px.y), s);
    vec2 lap = (4.0 * n4 + nd - 20.0 * s) / (6.0 * uH * uH);

    // The step: 0.05 uH, so a wave crosses the screen at the same speed whatever uH is (as long
    // as diffusion allows up to uH 0.4: 0.25 uH^2)
    float dt = 0.05 * uH;
    // diffusion, and v's reaction, explicitly
    float u0 = s.x + dt * lap.x;
    float v = s.y + dt * (s.x - s.y + uDv * lap.y);
    // u's reaction, implicitly: solve x = u0 + dt R(x) / eps by Newton's method
    float k = dt / uEps;
    float u = clamp(u0, 0.0, 1.0);
    for (int i = 0; i < 4; i++) {
        float d = u + uQ;
        float r = u - u * u - f * v * (u - uQ) / d;
        float dr = 1.0 - 2.0 * u - f * v * 2.0 * uQ / (d * d);
        u -= (u - u0 - k * r) / (1.0 - k * dr);
        u = clamp(u, 0.0, 1.0);
    }

    // A spot set off this step (the pre-pass found where, if anywhere): u jumps up within KICK
    vec4 e = texture2D(uEvent, vec2(0.5));
    vec2 d = cell - vec2(unpack(e.rg), unpack(e.ba)) * uSimSize;
    if (e.r + e.g > 0.0 && dot(d, d) < KICK * KICK) u = 0.9;
    gl_FragColor = vec4(pack(u), pack(v));
}
