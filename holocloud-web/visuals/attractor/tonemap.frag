// Attractor: colours the three light maps from points.frag, running the brightest spots toward
// white.
precision mediump float;
uniform sampler2D uTex;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorPulse;
varying vec2 vUV;
void main() {
    vec3 d = texture2D(uTex, vUV).rgb * 8.0;
    vec3 col = uColorA * (1.0 - exp(-d.r)) + uColorB * (1.0 - exp(-d.g))
             + uColorPulse * (1.0 - exp(-d.b));
    float hot = 1.0 - exp(-(d.r + d.g + d.b) * 0.05);
    col += vec3(0.5) * hot * hot;
    gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}
