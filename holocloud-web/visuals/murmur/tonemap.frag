// Murmur: colours the two density maps from points.frag.
//   red + blue = ink: red is ink leaning to the ink colour, blue ink leaning to the second
//                colour, so each pixel gets the blend of the specks on it. Sparse shows those
//                colours; piled-up lightens toward the highlight.
//   green      = dust: loose specks in their own, paler colour.
precision mediump float;
uniform sampler2D uTex;
uniform vec3 uColorDeep;
uniform vec3 uColorHigh;
uniform vec3 uColorDust;
uniform vec3 uColorTeal;
varying vec2 vUV;
void main() {
    vec3 d = texture2D(uTex, vUV).rgb * 8.0;
    float i = d.r + d.b;
    float a = 1.0 - exp(-i);
    vec3 base = mix(uColorDeep, uColorTeal, d.b / max(i, 0.0001));
    // Piling up lightens each speck's own shade by the step from the ink colour to the
    // highlight, so teal specks brighten to a lighter teal rather than all turning one blue.
    vec3 ink = base * a + (uColorHigh - uColorDeep) * (a * a);
    vec3 dust = uColorDust * (1.0 - exp(-d.g * 1.5));
    gl_FragColor = vec4(min(ink + dust, vec3(1.0)), 1.0);
}
