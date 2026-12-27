import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// One sheet of slightly slanted streaks
float rainLayer(vec2 px, float column, float speed, float len, float seed) {
    float cell = len * 6.0;
    px.x += px.y * 0.12;
    float c = floor(px.x / column);
    px.y -= mod(u_time * speed, cell * 289.0) + hash(vec2(c, seed)) * cell;
    vec2 id = vec2(c, mod(floor(px.y / cell), 289.0));
    if (hash(id + seed) > 0.55)
        return 0.0;
    float x = (0.2 + 0.6 * hash(id + seed + 17.0)) * column;
    float across = 1.0 - smoothstep(0.3, 1.2, abs(mod(px.x, column) - x));
    float along = mod(px.y, cell) / len;          // fades towards the tail
    return across * along * step(along, 1.0);
}
`;

const CODE = `
vec2 px = cogl_tex_coord0_in.xy * vec2(u_width, u_height);
float alpha = rainLayer(px, 14.0, 650.0, 18.0, 1.0) * 0.25
            + rainLayer(px, 23.0, 850.0, 28.0, 2.0) * 0.35
            + rainLayer(px, 41.0, 1100.0, 42.0, 3.0) * 0.45;
alpha = min(alpha, 0.6);
cogl_color_out = vec4(vec3(0.75, 0.82, 0.92) * alpha, alpha);
`;

export default GObject.registerClass(
class GdmWeatherRainEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(
            Cogl.SnippetHook.FRAGMENT, DECLARATIONS, CODE, true);
    }
});
