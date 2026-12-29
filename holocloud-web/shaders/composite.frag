// Final image: sharp specks plus the blurred glow, faded by uBright for sleep and wake.
precision mediump float;
uniform sampler2D uColor;
uniform sampler2D uGlow;
uniform float uGlowAmt;
uniform float uBright;
varying vec2 vUV;
void main() {
    vec3 c = texture2D(uColor, vUV).rgb + texture2D(uGlow, vUV).rgb * uGlowAmt;
    gl_FragColor = vec4(min(c, vec3(1.0)) * uBright, 1.0);
}
