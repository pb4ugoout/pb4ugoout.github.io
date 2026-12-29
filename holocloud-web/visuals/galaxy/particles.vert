// Galaxy. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// Three kinds of star, picked per particle by aSeed.w:
//   - core (10%): a flattened 3D bulge of old, warm stars, turning as one;
//   - disc (87.5%): an exponential disc. Each star orbits at its own speed, faster near the middle
//     (a flat rotation curve: speed ~ 1/radius). The spiral arms are a density wave: a fixed
//     logarithmic spiral pattern turning slowly as a whole. Stars light up as they pass through
//     an arm, so the arms never wind up into a blur. About 1 disc star in 12 belongs to one of 60
//     small clusters, pink star-forming knots that glow only while passing through an arm.
//     Inner disc stars are warm, outer ones blue;
//   - nearby (2.5%): sparse stars scattered around the galaxy, twinkling, fixed in space, so the
//     galaxy rocking among them shows its depth.
// Then the whole galaxy is tilted toward the viewer and slowly rocks.
//
// Channels for points.frag: vA = blue (arm) light, vC = warm (core) light, vK = knot light.
// Every speed is a whole multiple of STEP, one turn per period, so the wrap is invisible.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
uniform float uArms;    // 1..4 spiral arms
uniform float uPitch;   // arm angle, degrees
uniform float uWidth;   // arm width
uniform float uTilt;    // degrees from face-on
uniform float uSpin;    // orbit and pattern speed
uniform float uSize;    // overall size
uniform float uCore;    // bulge brightness
uniform float uKnots;   // knot brightness
uniform float uSway;    // how much it rocks

varying float vA;
varying float vC;
varying float vK;

const float TAU = 6.2831853;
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
// A speed rounded to a whole number of turns per period.
float q(float w) { return floor(w / STEP + 0.5) * STEP; }

void main() {
    float t = uTime;
    float kind = aSeed.w;
    // More random numbers per star, from its own seeds.
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);

    vec3 p;                     // disc in x-y, its axis along z
    float a = 0.0, c = 0.0, k = 0.0, big = 0.0;
    if (kind < 0.10) {
        // Core: a 3D gaussian ball, flattened, turning as a whole.
        float rr = sqrt(-2.0 * log(1.0 - 0.999 * aSeed.x)) * 0.085;
        float ct = 2.0 * aSeed.y - 1.0, st = sqrt(1.0 - ct * ct);
        vec2 e = cs(aSeed.z * TAU + t * q(0.08 * uSpin));
        p = vec3(st * e.x, st * e.y, ct * 0.6) * rr;
        c = (0.12 + 0.4 * h1 * h1) * uCore;
        big = step(0.985, h3);
    } else if (kind > 0.975) {
        // Nearby stars: scattered round the galaxy, fixed in space, twinkling.
        p = (aSeed.xyz * 2.0 - 1.0) * vec3(1.25, 1.25, 1.0);
        float tw = 0.65 + 0.35 * wv(t * q(1.3) + h3 * TAU);
        float b = (0.25 + 1.6 * h1 * h1 * h1) * tw;
        a = b * 0.6; c = b * 0.5;
        big = step(0.75, h2);
    } else {
        // Disc star at radius r (exponential disc), orbiting at its own speed.
        float r = min(0.05 + 0.36 * -log(1.0 - 0.94 * aSeed.x), 1.2);
        float ang = aSeed.y * TAU;
        float rs = r;   // the radius its orbit speed comes from
        float knot = step(0.92, h2);
        if (knot > 0.5) {
            // A knot star: gathered round one of 60 cluster centres spread over the disc.
            float idx = floor(aSeed.y * 60.0);
            float rc = 0.14 + 0.72 * fract(idx * 0.618034);
            float spread = sqrt(-2.0 * log(1.0 - 0.999 * h1)) * 0.012;
            vec2 o = cs(h3 * TAU) * spread;
            r = rc + o.x;
            rs = rc;    // the whole cluster orbits together, so it doesn't smear apart
            ang = fract(idx * 0.3819660 + 0.11) * TAU + o.y / rc;
        }
        float phi = ang + t * q(0.035 * uSpin / (rs + 0.12));
        // Angle to the nearest arm of the spiral pattern, which turns slowly as a whole.
        float arms = floor(uArms + 0.5);
        float sector = TAU / arms;
        float pat = log(r / 0.04) / tan(radians(uPitch)) + t * q(0.012 * uSpin);
        float d = (fract((phi - pat) / sector + 0.5) - 0.5) * sector;
        float wid = 0.05 * uWidth * (0.45 + r);
        float arm = exp(-(d * r) * (d * r) / (wid * wid));
        // A thin disc, thicker toward the edge.
        float hgt = sqrt(-2.0 * log(1.0 - 0.999 * h1)) * wv(h2 * TAU) * 0.016 * (1.0 + r);
        vec2 e = cs(phi);
        p = vec3(e * r, hgt);
        float b = (0.15 + 1.5 * arm) * (0.5 + h3);
        float warm = exp(-r / 0.16);
        c = b * warm;
        a = b * (1.0 - warm);
        // Knots glow pink only while in an arm (and leave little blue light of their own).
        k = knot * arm * arm * 3.0 * uKnots;
        a *= 1.0 - 0.8 * knot * min(uKnots, 1.0);
        big = step(0.985, h3);
    }

    // View: tilt away from face-on, rocking gently, and swaying side to side.
    float incl = radians(uTilt) + 0.14 * uSway * wv(t * STEP * 3.0);
    vec2 ti = cs(incl);
    float y1 = p.y * ti.x - p.z * ti.y;
    float z1 = p.y * ti.y + p.z * ti.x;
    vec2 ya = cs(0.45 * uSway * wv(t * STEP * 2.0 + 1.0));
    float x2 = p.x * ya.x + z1 * ya.y;
    float z2 = -p.x * ya.y + z1 * ya.x;
    float pr = 3.0 / (3.0 - z2);  // perspective

    gl_Position = vec4(vec2(x2, -y1) * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint * (1.0 + big);

    // A few stars are drawn bigger; keep their light about the same per pixel.
    float g = uGain * 0.55 * uSize * uSize / (1.0 + 2.0 * big);
    vA = a * g;
    vC = c * g;
    vK = k * g;
}
