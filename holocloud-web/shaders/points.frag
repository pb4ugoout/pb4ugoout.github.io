// Shared fragment shader for particle visuals: each point adds its ink (vW) to the
// red channel; additive blending sums them into a density map.
precision mediump float;
varying float vW;
void main() {
    gl_FragColor = vec4(vW, 0.0, 0.0, 1.0);
}
