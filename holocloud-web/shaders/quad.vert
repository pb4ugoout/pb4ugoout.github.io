// Full-screen quad. uUV rotates or mirrors the texture lookup (identity for the internal passes).
attribute vec2 aPos;
uniform mat2 uUV;
varying vec2 vUV;
void main() {
    gl_Position = vec4(aPos, 0.0, 1.0);
    vUV = uUV * (aPos * 0.5) + 0.5;
}
