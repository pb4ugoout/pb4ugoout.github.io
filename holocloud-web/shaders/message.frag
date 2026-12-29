// A message image (white text on black, drawn by the controller), tinted a soft blue.
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUV;
void main() {
    gl_FragColor = vec4(texture2D(uTex, vUV).r * vec3(0.62, 0.80, 1.0), 1.0);
}
