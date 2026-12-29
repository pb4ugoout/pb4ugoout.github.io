// Shared colour ramp for particle visuals: ink density -> colour.
// Sparse ink shows uColorDeep; where specks pile up it shifts toward uColorHigh.
// A visual can supply its own tonemap.frag instead.
precision mediump float;
uniform sampler2D uTex;
uniform vec3 uColorDeep;
uniform vec3 uColorHigh;
varying vec2 vUV;
void main() {
    float d = texture2D(uTex, vUV).r * 8.0;
    float a = 1.0 - exp(-d);
    gl_FragColor = vec4(uColorDeep * a + (uColorHigh - uColorDeep) * (a * a), 1.0);
}
