// Wireframe: outer lines in the line colour, inner lines in the inner colour, corners (where line
// ends pile up) in the highlight. Lines crossing only get brighter in their own colours.
precision mediump float;
uniform sampler2D uTex;
uniform vec3 uColorDeep;
uniform vec3 uColorHigh;
uniform vec3 uColorInner;
varying vec2 vUV;
void main() {
    vec3 d = texture2D(uTex, vUV).rgb * 8.0;
    vec3 c = uColorDeep * (1.0 - exp(-d.r)) + uColorInner * (1.0 - exp(-d.b))
           + uColorHigh * (1.0 - exp(-d.g));
    gl_FragColor = vec4(min(c, vec3(1.0)), 1.0);
}
