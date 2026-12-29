// Galaxy: colours the three light maps from points.frag, and where light piles up (the core, the
// brightest arm segments) it runs toward white, like an overexposed photo of a galaxy.
precision mediump float;
uniform sampler2D uTex;
uniform vec3 uColorArms;
uniform vec3 uColorCore;
uniform vec3 uColorKnots;
varying vec2 vUV;
void main() {
    vec3 d = texture2D(uTex, vUV).rgb * 8.0;
    vec3 col = uColorArms * (1.0 - exp(-d.r)) + uColorCore * (1.0 - exp(-d.g))
             + uColorKnots * (1.0 - exp(-d.b));
    float hot = 1.0 - exp(-(d.r + d.g + d.b) * 0.04);
    col += vec3(0.5) * hot * hot;
    gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}
