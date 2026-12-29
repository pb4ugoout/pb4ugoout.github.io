// Solar system. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// Each particle is one of:
//   - the Sun (4%): a bright core with a soft halo;
//   - an orbit (30%): a point on one planet's orbit, from its orbital elements;
//   - a planet (18%): part of a small ball at the planet's real position today, found by solving
//     Kepler's equation for the date (uDays, days since J2000, from the clock). Saturn gets its
//     rings, tilted as they really are;
//   - a named star (12%): one of the brightest stars, in its true direction;
//   - the Milky Way (28%): a band along the galactic plane, brightest toward the galactic centre;
//   - a faint star (8%): scattered at random.
// The stars and the Milky Way sit on a sphere round the system, so the planets are seen against
// the constellations behind them. Positions are in the ecliptic frame (x toward the March
// equinox, z toward ecliptic north); distances are squeezed by uSpread so all 8 orbits fit.
// The view turns round the ecliptic pole, tilted toward the viewer, and rocks gently.
//
// vCol is light in real colours; points.frag adds it up and tonemap.frag exposes it.
// Every speed is a whole multiple of STEP, one turn per period, so the wrap is invisible.
attribute vec4 aSeed;

uniform float uTime;
uniform float uDays;      // the real date: days since 2000-01-01 12:00
uniform float uGain;
uniform float uPoint;
// Per planet, from make_data.py: (a in AU, e, mean anomaly at J2000, radians per day),
// (P, drawn size) and (Q, colour as r*65536 + g*256 + b): P points to perihelion, Q 90 degrees on.
uniform vec4 uOrbA[8];
uniform vec4 uOrbP[8];
uniform vec4 uOrbQ[8];
uniform vec3 uGalC;       // toward the galactic centre
uniform vec3 uGalB;       // along the galactic plane, 90 degrees from it
uniform vec3 uGalN;       // the galactic pole
const int NSTARS = 88;    // the uStar lines in visual.txt
uniform vec4 uStar[NSTARS];  // direction, colour class + brightness / 10

uniform vec3 uColorSun;
uniform vec3 uColorOrbit;
uniform float uTilt;
uniform float uSpin;
uniform float uSize;
uniform float uSpread;
uniform float uPlanetSize;
uniform float uOrbits;
uniform float uStars;
uniform float uMilky;
uniform float uSway;

varying vec3 vCol;

const float TAU = 6.2831853;
const float STEP = 0.005;   // rad/s: one turn per period (400 pi seconds)
const float SYS = 0.8;      // drawn radius of Neptune's orbit
const float SKY = 1.3;      // radius of the sphere of stars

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
// A gaussian random number from two uniform ones.
float gauss(float u, float v) { return sqrt(-2.0 * log(1.0 - 0.999 * u)) * wv(v * TAU); }
// A random direction from two uniform numbers.
vec3 sphere(float u, float v) {
    float z = 2.0 * u - 1.0;
    vec2 e = cs(v * TAU);
    return vec3(e * sqrt(1.0 - z * z), z);
}

// Squeezes distances from the Sun: AU -> drawn units, with Neptune's orbit at SYS.
float squeezeR(float r) { return SYS * pow(r / 30.07, uSpread); }
vec3 squeeze(vec3 p) {
    float r = max(length(p), 1e-4);
    return p * (squeezeR(r) / r);
}
// The point on planet i's orbit at eccentric anomaly E, in AU.
vec3 orbit(int i, float E) {
    vec4 A = uOrbA[i];
    vec2 c = cs(E);
    return A.x * ((c.x - A.y) * uOrbP[i].xyz + sqrt(1.0 - A.y * A.y) * c.y * uOrbQ[i].xyz);
}
// Planet i's eccentric anomaly today: Kepler's equation M = E - e sin E, by iteration.
float anomaly(int i) {
    vec4 A = uOrbA[i];
    float M = A.z + A.w * uDays;
    M -= TAU * floor(M / TAU);
    float E = M + A.y * wv(M);
    E = M + A.y * wv(E);
    E = M + A.y * wv(E);
    E = M + A.y * wv(E);
    return E;
}
vec3 unpack(float c) {
    float r = floor(c / 65536.0);
    float g = floor((c - r * 65536.0) / 256.0);
    return vec3(r, g, c - r * 65536.0 - g * 256.0) / 255.0;
}
vec3 starColour(float cls) {
    vec3 c = vec3(0.72, 0.82, 1.0);                        // blue-white
    c = mix(c, vec3(1.0, 1.0, 1.0), step(0.5, cls));       // white
    c = mix(c, vec3(1.0, 0.93, 0.75), step(1.5, cls));     // yellow
    c = mix(c, vec3(1.0, 0.75, 0.5), step(2.5, cls));      // orange
    c = mix(c, vec3(1.0, 0.55, 0.42), step(3.5, cls));     // red
    return c;
}

void main() {
    float t = uTime;
    float k = aSeed.w;
    float h1 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float h2 = fract(aSeed.y * 53.1 + aSeed.w * 29.7);
    float h3 = fract(aSeed.x * 37.3 + aSeed.z * 71.9);

    vec3 p;
    vec3 col;
    float big = 0.0;
    if (k < 0.04) {
        // The Sun: a dense core and a soft halo.
        float halo = step(0.028, k);
        float rr = abs(gauss(aSeed.x, aSeed.y)) * mix(0.016, 0.045, halo);
        p = sphere(aSeed.z, h1) * rr;
        col = uColorSun * mix(0.5, 0.12, halo);
    } else if (k < 0.34) {
        // Orbit lines, evenly bright: outer orbits are longer, so each point there is brighter.
        int i = int(aSeed.x * 8.0);
        p = squeeze(orbit(i, aSeed.y * TAU));
        col = uColorOrbit * 0.25 * squeezeR(uOrbA[i].x) * uOrbits;
    } else if (k < 0.52) {
        // Planets: a small ball at today's position.
        int i = int(aSeed.x * 8.0);
        vec3 c = squeeze(orbit(i, anomaly(i)));
        float size = uOrbP[i].w * 0.009 * uPlanetSize;
        vec3 pc = unpack(uOrbQ[i].w);
        if (i == 5 && h2 < 0.45) {
            // Saturn's rings, in its equator: tipped 28 degrees to the ecliptic, node at 169.5.
            vec3 nrm = vec3(0.0855, 0.4625, 0.8825);
            vec3 ua = normalize(cross(nrm, vec3(0.0, 0.0, 1.0)));
            vec3 ub = cross(nrm, ua);
            vec2 e = cs(aSeed.y * TAU);
            float rr = size * (1.5 + 0.9 * h3 * h3);
            p = c + (e.x * ua + e.y * ub) * rr;
            col = pc * 0.08;
        } else {
            p = c + sphere(aSeed.y, aSeed.z) * size * sqrt(h3);
            col = pc * 0.12;
        }
        col /= uOrbP[i].w * uOrbP[i].w;   // big planets spread their light over more pixels
    } else {
        // The sky: on a sphere round everything.
        if (k < 0.64) {
            // The brightest stars, in their true directions.
            vec4 s = uStar[int(aSeed.x * float(NSTARS))];
            float b = fract(s.w) * 10.0;
            float tw = 0.8 + 0.2 * wv(t * q(1.7) + h1 * TAU);
            p = s.xyz * SKY;
            col = starColour(floor(s.w)) * b * tw * 0.35 * uStars;
            big = step(1.2, b);
        } else if (k < 0.92) {
            // The Milky Way: a band round the galactic plane, thicker and brighter in the middle.
            float l = (aSeed.x - 0.5) * TAU;
            float core = exp(-l * l * 0.9);
            float lat = gauss(aSeed.y, aSeed.z) * (0.07 + 0.12 * core);
            vec2 e = cs(l);
            p = normalize(e.x * uGalC + e.y * uGalB + lat * uGalN) * SKY;
            col = vec3(0.75, 0.8, 1.0) * (0.3 + 0.7 * core) * h1 * h1 * 0.6 * uMilky;
        } else {
            // Faint stars everywhere.
            p = sphere(aSeed.x, aSeed.y) * SKY;
            col = vec3(0.85, 0.9, 1.0) * h1 * h1 * h1 * 0.6 * uStars;
        }
    }

    // View: turn round the ecliptic pole, tip toward the viewer, rock and sway gently.
    vec2 r = cs(t * q(0.02 * uSpin));
    p.xy = vec2(p.x * r.x - p.y * r.y, p.x * r.y + p.y * r.x);
    float incl = radians(uTilt) + 0.12 * uSway * wv(t * STEP * 3.0);
    vec2 ti = cs(incl);
    float y1 = p.y * ti.x - p.z * ti.y;
    float z1 = p.y * ti.y + p.z * ti.x;
    vec2 ya = cs(0.35 * uSway * wv(t * STEP * 2.0 + 1.0));
    float x2 = p.x * ya.x + z1 * ya.y;
    float z2 = -p.x * ya.y + z1 * ya.x;
    float pr = 3.0 / (3.0 - z2);  // perspective

    gl_Position = vec4(vec2(x2, -y1) * uSize * pr, 0.0, 1.0);
    gl_PointSize = uPoint * (1.0 + big);
    vCol = col * uGain * uSize * uSize / (1.0 + 3.0 * big);
}
