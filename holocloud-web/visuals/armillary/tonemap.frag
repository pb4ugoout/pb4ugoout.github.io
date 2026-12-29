// Armillary: exposes the summed light, each colour channel on its own, and runs the brightest
// spots (the streak heads, the centre) toward white.
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUV;
void main() {
    vec3 d = texture2D(uTex, vUV).rgb * 8.0;
    vec3 col = 1.0 - exp(-d);
    float hot = 1.0 - exp(-(d.r + d.g + d.b) * 0.04);
    col += vec3(0.6) * hot * hot;
    gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}
