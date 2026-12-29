// Murmur. GLSL ES 1.00 (OpenGL ES 2.0 / WebGL 1).
//
// Modelled on close-up footage of Apple's setup cloud, measured frame by frame:
//   - It's a hollow ball turning slowly, seen through. Optical flow along horizontal slices finds
//     specks moving two opposite ways at once (near side and far side), fastest across the middle.
//   - Creases are short, separate pieces, each its own thing: tracked through the footage, about
//     10 to 20 show at a time, typically 7% of the radius long (a few up to a quarter), each
//     lasting about half a second. They ride the spin and change shape as they go.
//   - A crease doesn't assemble from specks flying in. A soft smudge sharpens in place into a dark
//     line with a hard edge on one side and dust trailing off the other.
//   - Creases flow: they travel across the surface faster than the spin alone carries them,
//     morphing as they go, rather than blinking in place.
//   - Their timing is loose: no shared beat. Nearby creases tend to come and go together and
//     neighbouring areas follow, like a flock, but nothing repeats on a rhythm.
//   - The specks don't change colour.
//
// So every speck sits a fixed random depth off a crumpled, drifting sheet. Small islands on the
// sheet come and go; inside one the layer pulls thin and the crease line there brightens.

// Two kinds of speck, fixed per speck: vivid ink (fine grain, red channel) and neutral dust
// (coarser, green channel), coloured separately in tonemap.frag.
//
// Same contract as other particle visuals (aSeed, uTime, uGain, uPoint), plus vD for dust.
// Every speed applied to uTime is a multiple of 1/200, so all motion loops at the 400 x pi period.
attribute vec4 aSeed;

uniform float uTime;
uniform float uGain;
uniform float uPoint;
// The sliders below all run -1..+1 around the tuned look (0); see rel() in main().
uniform float uCrumple;  // how sharply the sheet folds along a crease
uniform float uFolds;    // how close together crease lines are (how many fit in one crease patch)
uniform float uClump;    // how many creases show at once
uniform float uScatter;  // how far specks sit from the surface
uniform float uWide;     // how strongly the haze gathers into wide currents with empty stretches
uniform float uHollow;   // how much dust sits inside the shell rather than outside
uniform float uDust;     // dust brightness
uniform float uScale;    // overall size
uniform float uSpin;     // how fast the ball turns (at 0, about once every two minutes)
uniform float uFlow;     // how fast the specks drift and creases come and go
uniform float uVariety;  // how many ink specks lean toward the second colour

varying float vW;  // ink
varying float vD;  // dust
varying float vT;  // this ink speck's shade: 0 = ink colour, 1 = second colour

// A cheap stand-in for sin() (within 2%): the Pi's GPU has no sine instruction.
float wv(float x) {
    float t = abs(fract(x * 0.15915494 - 0.25) - 0.5) * 2.0;
    return t * t * (6.0 - 4.0 * t) - 1.0;
}

// The same wave and its slope (about cos(x)) together, sharing the work.
vec2 wvs(float x) {
    float u = fract(x * 0.15915494 - 0.25) - 0.5;
    float t = abs(u) * 2.0;
    return vec2(t * t * (6.0 - 4.0 * t) - 1.0, sign(u) * 3.8197 * t * (1.0 - t));
}


// A slider value o from -1 to +1 mapped onto a setting: lo at -1, mid at 0, hi at +1.
float rel(float o, float lo, float mid, float hi) {
    return mid + o * (o < 0.0 ? mid - lo : hi - mid);
}

// One wave running along k that pushes specks sideways to k. Sideways pushes slide specks past
// each other without piling them into stripes (the idea behind "curl noise" for smoke).
vec3 tw(vec3 p, vec3 k, vec3 r, float phase) {
    return wv(dot(p, k) + phase) * normalize(cross(k, r));
}

void main() {
    // Every Ink slider runs from -1 to +1 with 0 in the middle. 0 is the tuned look; -1 and +1
    // reach the low and high ends below (setting, then its value at -1, 0 and +1).
    float crumple = rel(uCrumple, 0.0, 2.0, 3.0);
    float folds = rel(uFolds, 0.0, 0.85, 1.5);
    float scatter = rel(uScatter, 0.1, 1.5, 3.0);
    float clump = rel(uClump, 0.0, 1.0, 1.5);
    float wide_amt = rel(uWide, 0.0, 0.85, 1.0);
    float hollow = rel(uHollow, 0.0, 0.15, 1.0);
    float dust = rel(uDust, 0.0, 1.05, 2.5);
    float size = rel(uScale, 0.6, 1.11, 1.2);
    float spinv = rel(uSpin, 0.0, 1.0, 3.0);
    float flow = rel(uFlow, 0.1, 1.0, 3.0);
    float variety = rel(uVariety, 0.0, 0.5, 1.0);

    float z = aSeed.x * 2.0 - 1.0;
    float ang = aSeed.y * 6.2831853;
    float s = sqrt(max(0.0, 1.0 - z * z));
    vec3 dir = vec3(s * wv(ang + 1.5707963), z, s * wv(ang));

    // Two clocks: tf for everything the specks do (Drift speed), uTime itself for the spin
    // (Spin speed). Both sliders move in steps of 0.1 and every speed below is a multiple of
    // 0.05, so every motion still lands on a multiple of 1/200 and the loop stays seamless.
    float tf = uTime * (floor(flow * 10.0 + 0.5) * 0.1);

    // Timing. There's no clock shared by the whole ball. Each region has its own slow rhythm
    // (two waves at unrelated speeds), and the phase of that rhythm is set by a field over the
    // ball that itself drifts quite fast, which speeds each region's rhythm up and slows it down
    // as it passes, so no region keeps a steady beat. Neighbours stay roughly in step, like a
    // flock, while separate regions drift in and out of step, so creases never all come and go
    // together and the pattern never repeats on a beat.
    float ph1 = 3.0 * wv(dot(dir, vec3(1.69, -1.17, 1.43)) + tf * 0.45);
    float ph2 = 2.6 * wv(dot(dir, vec3(-0.88, 1.55, 0.77)) - tf * 0.35 + 1.0);
    float env = smoothstep(-0.9, 0.3, 0.6 * wv(tf * 3.0 + ph1) + 0.4 * wv(tf * 2.2 + ph2 + 2.0));
    // Creases come in loose groups: the same drifting field marks a few broad areas where creases
    // can show at all, with empty stretches between. Within a group they share roughly the same
    // timing (the field above), so creases close together come and go together.
    float grp = smoothstep(-0.3, 0.8, ph1 * 0.333 + ph2 * 0.385);

    // The sheet, and the current that carries the specks. Three travelling waves push specks
    // sideways along the surface, each at its own speed and angle, so every speck drifts around
    // in slow loops of its own and neighbours flow together in broad eddies, independent of the
    // spin. (Sideways only: a wave that pushes specks along its own direction piles them into
    // bands, and bands on a ball look like rings.) Creases are read on the moved sheet, so they
    // ride the current too.
    vec3 b = tf * vec3(-0.7, 0.6, -0.55) + vec3(0.5, 4.1, 5.3);
    vec3 c = tf * vec3(0.2, -0.15, 0.4) + vec3(0.9, 2.2, 3.8);  // crease lines move slowly
    vec3 p = dir * 0.88;
    vec3 q = p + 0.1 * (tw(p, vec3(-3.1, 2.6, 1.7), vec3(0.6, 0.7, -0.3), b.x)
                      + tw(p, vec3(2.2, 1.4, -3.5), vec3(-0.5, 0.4, 0.8), b.y)
                      + tw(p, vec3(1.6, -3.9, -1.3), vec3(0.9, 0.2, 0.4), b.z));
    q -= dir * dot(q - p, dir);  // along the surface only, so the outline stays round
    // Wide currents of thicker and thinner haze. A broad, gentle pattern (three waves at
    // unrelated angles, so no rings or bands, each feature about a third of the ball across)
    // read on the moving sheet, so it flows with the specks and drifts on its own too. In thin
    // stretches loose specks fade somewhat and spread a little further off the surface, which
    // opens up emptiness without anything looking clumped. Haze currents (uWide) sets how much.
    float wide = smoothstep(-1.4, 1.2, 0.45 * ph1 * 0.333
                 + wv(dot(q, vec3(1.9, 1.2, -2.1)) + tf * 0.25)
                 + 0.8 * wv(dot(q, vec3(-1.4, 2.4, 1.1)) - tf * 0.3 + 1.0));

    // Where a crease shows: small, separate islands, each its own thing. They're looked up on a
    // copy of the moving sheet that also slowly turns, so the islands travel across the surface
    // (on top of the spin and the current) and morph only slowly as they go: creases flow rather
    // than blink. Two unrelated wave patterns (and a fifth wave) are added, so islands
    // don't sit on a regular grid. Matched to Apple's footage by tracking every crease: about half
    // a second each, typically 7-10% of the radius long, drifting at about 0.07 radius per second.
    float om = tf * 0.8;
    float cm = wv(om + 1.5707963), sm = wv(om);
    vec3 qi = vec3(q.x, q.y * cm - q.z * sm, q.y * sm + q.z * cm);
    float I = (wv(dot(qi, vec3(6.1, -3.7, 4.4)) + tf * 0.2 + 0.4) * wv(dot(qi, vec3(-4.2, 5.6, 3.1)) - tf * 0.15 + 1.9)
             + 0.9 * wv(dot(qi, vec3(4.52, 6.71, -7.95)) + tf * 0.1 + 3.1) * wv(dot(qi, vec3(-6.66, -3.15, -5.69)) - tf * 0.15 + 0.7)
             + 0.5 * wv(dot(qi, vec3(1.76, -5.04, -1.52)) + tf * 0.1 + 5.0)) * 0.625;
    float th = 0.26 - (clump - 0.5) * 0.3;
    float coh = smoothstep(th, th + 0.45, I * env);  // soft, so creases fade rather than flash
    // How long creases last, and when they all go. A slow level shared by the whole ball sweeps
    // down to nothing now and then, and back up (three waves at unrelated speeds, so the dips come
    // at uneven times and go unevenly deep). Each neighbourhood has its own cut-off on that level:
    // smooth across the ball, so creases close together stop and start together, with a little
    // finer variation so even neighbours aren't exactly in step. As the level falls, areas drop
    // out one after another, each fading gradually, until the ball is quiet; as it rises they
    // come back in a different order.
    float level = clamp(1.2 * (0.5 * wv(tf * 2.0 + 0.7) + 0.3 * wv(tf * 3.1 + 2.0)
                             + 0.2 * wv(tf * 1.3 + 4.0)) + 0.9, 0.0, 1.0);
    // The cut-offs are read on the turning, drifting copy of the sheet the islands use, and
    // drift on their own as well, so a different set of areas goes first each time.
    float cut = 0.5 + 0.25 * wv(dot(qi, vec3(1.9, -1.3, 1.6)) + tf * 0.45)
              + 0.15 * wv(dot(qi, vec3(4.1, -2.9, 3.3)) + 1.3);
    // A wide band around each cut-off, so an area takes about half a second to fade in or out
    // as the level passes, rather than popping.
    coh *= smoothstep(cut - 0.3, cut + 0.3, level) * grp;

    // Crease lines: where a field of three waves (unrelated directions and sizes) crosses zero.
    // One wave alone would cross zero along rings around the ball; three mixed together give
    // lines that wander, hook and break off, like crumpled paper. Outside an island nothing
    // happens at all, so no line is visible there. Inside one, specks near a line are pulled
    // onto it (one step of Newton's method along the field's slope), so the crease forms by
    // specks gathering, and the sheet folds inward along it. Folds per crease sets how close
    // together the lines are (how many fit in one island); Crumple sets how sharp the fold is.
    float fm = 0.4 + 0.8 * folds;
    vec3 k1 = fm * vec3(5.3, -4.1, 6.7);
    vec3 k2 = fm * vec3(-7.2, 3.3, 4.6);
    vec3 k3 = fm * vec3(3.9, 8.1, -2.6);
    vec2 w1 = wvs(dot(q, k1) + c.x), w2 = wvs(dot(q, k2) + c.y), w3 = wvs(dot(q, k3) + c.z);
    float N = w1.x + 0.8 * w2.x + 0.6 * w3.x;
    vec3 g = w1.y * k1 + 0.8 * w2.y * k2 + 0.6 * w3.y * k3;
    g -= dir * dot(g, dir);  // slope along the surface only
    float near = 1.0 - smoothstep(0.25, 0.9, abs(N));  // specks close enough to a line to join it
    float gather = coh * near * 0.85;
    q -= g * (N / (dot(g, g) + 6.0)) * gather;
    float Nr = abs(N) * (1.0 - gather);  // how far from the line the speck ends up
    q += dir * (crumple * 0.07 * coh * (min(abs(N), 1.0) - 0.45));  // V-shaped fold inward
    float nr = 1.0 - min(Nr * 3.0, 1.0);
    nr *= nr;

    // (Every per-speck random pick below comes from the speck's own random numbers, aSeed.z and
    // .w, never from where it sits, aSeed.x and .y: mixing in position makes the picks change in
    // bands across the ball, which shows up as rings.)
    // Every speck sits a fixed random depth off the sheet (exponential: most close, a few far),
    // mostly outward. Inside an island the layer pulls thin, so the crease comes into focus in
    // place, with a hard edge on the sheet side and dust trailing off the other. Elsewhere it
    // stays a soft layer hugging the shell, which is what makes the ball look hollow. About one
    // speck in fifteen sits in a thicker layer: the spray around the outside. "Distance from
    // surface" (uScatter) scales all of it.
    float h2 = fract(aSeed.z * 91.7 + aSeed.x * 17.3);
    float e = -log(1.0 - 0.999 * h2);
    float side = 1.0 - 2.0 * step(fract(aSeed.z * 37.1 + aSeed.w * 13.7), 0.25 * (1.3 - hollow));
    float L = mix(0.12 * scatter * (1.0 + wide_amt * (1.8 - 2.4 * wide)), 0.008, coh) + step(0.93, aSeed.w) * 0.3 * scatter;
    q += dir * (side * e * L);

    // Slow spin around Y, then a 0.3 rad tilt toward the viewer.
    float spin = uTime * (floor(spinv * 10.0 + 0.5) * 0.005);
    float cs = wv(spin + 1.5707963), sn = wv(spin);
    float rn = inversesqrt(cs * cs + sn * sn);
    cs *= rn; sn *= rn;
    float x1 = q.x * cs + q.z * sn;
    float z1 = -q.x * sn + q.z * cs;
    float y1 = q.y * 0.9553365 - z1 * 0.2955202;
    float z2 = q.y * 0.2955202 + z1 * 0.9553365;
    float pr = 3.2 / (3.2 - z2);  // mild perspective

    float ink = step(aSeed.w, 0.55);  // 55 in 100 specks are ink
    gl_Position = vec4(vec2(x1, -y1) * 0.72 * size * pr, 0.0, 1.0);
    // Ink is fine grain; dust is coarser, so about half the dust specks are a pixel bigger.
    gl_PointSize = uPoint * (1.0 + (1.0 - ink) * step(0.55, fract(aSeed.y * 31.7 + aSeed.w * 11.3)));

    // Dust specks vary: mostly faint, some brighter (averages to 1).
    float hv = fract(aSeed.x * 83.3 + aSeed.w * 29.1);
    float dustB = 0.4 + 2.4 * hv * hv * hv;
    // Specks on a showing crease line are much brighter, so creases read as lines, not patches.
    // The loose haze is kept faint so the creases carry the picture.
    float depth = (0.45 + 0.35 * z2) * uGain * (0.45 + 3.6 * coh * nr);  // nearer specks add more
    depth *= mix(1.0 + wide_amt * (1.5 * wide - 0.9), 1.0, coh);  // wide currents; creases always show
    vW = ink * depth;
    vD = (1.0 - ink) * depth * dust * dustB;
    // Each ink speck has its own shade between the ink colour and the second colour, as in
    // Apple's cloud, where specks range from deep blue through to teal, spread evenly in
    // between. Colour variety sets how far toward the second colour they reach. Specks in a
    // showing crease keep close to the ink colour: Apple's creases are a deep, saturated blue.
    float ht = fract(aSeed.z * 53.7 + aSeed.w * 71.3);
    vT = min(1.0, ht * 2.0 * variety) * (1.0 - 0.8 * coh);  // creases stay deep blue
}
