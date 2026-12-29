// One direction of a 9-tap Gaussian blur, used twice (horizontal then vertical) for the glow.
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uStep;
varying vec2 vUV;
void main() {
    vec3 c = texture2D(uTex, vUV).rgb * 0.2270270;
    c += (texture2D(uTex, vUV + uStep).rgb       + texture2D(uTex, vUV - uStep).rgb)       * 0.1945946;
    c += (texture2D(uTex, vUV + 2.0 * uStep).rgb + texture2D(uTex, vUV - 2.0 * uStep).rgb) * 0.1216216;
    c += (texture2D(uTex, vUV + 3.0 * uStep).rgb + texture2D(uTex, vUV - 3.0 * uStep).rgb) * 0.0540541;
    c += (texture2D(uTex, vUV + 4.0 * uStep).rgb + texture2D(uTex, vUV - 4.0 * uStep).rgb) * 0.0162162;
    gl_FragColor = vec4(c, 1.0);
}
