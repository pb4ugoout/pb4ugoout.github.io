// Galaxy: blue (arm) light to red, warm (core) light to green, knot light to blue; additive
// blending sums them.
precision mediump float;
varying float vA;
varying float vC;
varying float vK;
void main() {
    gl_FragColor = vec4(vA, vC, vK, 1.0);
}
