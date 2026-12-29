// Attractor: left side light to red, right side light to green, pulse light to blue; additive
// blending sums them.
precision mediump float;
varying float vA;
varying float vB;
varying float vP;
void main() {
    gl_FragColor = vec4(vA, vB, vP, 1.0);
}
