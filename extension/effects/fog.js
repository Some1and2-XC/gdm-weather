import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;

float hash(vec2 p) {
    return fract(sin(dot(mod(p, 289.0), vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float clouds(vec2 p) {
    float sum = 0.0;
    float size = 0.5;
    for (int i = 0; i < 4; i++) {
        sum += noise(p) * size;
        p = p * 2.0 + 13.0;
        size *= 0.5;
    }
    return sum;
}
`;

const CODE = `
vec2 uv = cogl_tex_coord0_in.xy;
vec2 p = uv * vec2(u_width / u_height, 1.0) * vec2(2.0, 3.5);
float near = clouds(p + vec2(u_time * 0.04, 0.0));
float far = clouds(p * 0.6 - vec2(u_time * 0.015, 0.0) + 7.0);
float density = smoothstep(0.25, 0.75, (near + far) * 0.5);
float alpha = (0.12 + 0.45 * density) * mix(0.5, 1.0, uv.y);   // thicker low down
cogl_color_out = vec4(vec3(0.76, 0.79, 0.82) * alpha, alpha);
`;

export default GObject.registerClass(
class GdmWeatherFogEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(
            Cogl.SnippetHook.FRAGMENT, DECLARATIONS, CODE, true);
    }
});
