// Murmur: ink goes to the red and blue channels and dust to green, so tonemap.frag can colour
// them separately. Each ink speck splits its ink between red (the ink colour) and blue (the
// second colour) by its own shade, vT. Additive blending sums them into density maps.
precision mediump float;
varying float vW;
varying float vD;
varying float vT;
void main() {
    gl_FragColor = vec4(vW * (1.0 - vT), vD, vW * vT, 1.0);
}
