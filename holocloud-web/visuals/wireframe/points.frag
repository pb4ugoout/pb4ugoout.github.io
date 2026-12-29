// Wireframe: outer lines to red, corner glow to green, inner lines to blue; additive blending
// sums them.
precision mediump float;
varying float vW;
varying float vI;
varying float vC;
void main() {
    gl_FragColor = vec4(vW, vC, vI, 1.0);
}
