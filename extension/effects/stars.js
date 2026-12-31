import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;

float hash(vec2 p) {
    return fract(sin(dot(mod(p, 289.0), vec2(127.1, 311.7))) * 43758.5453);
}
`;

const CODE = `
vec2 uv = cogl_tex_coord0_in.xy;
vec2 px = uv * vec2(u_width, u_height);
vec2 id = floor(px / 70.0);
float a = hash(id);
float b = hash(id + 17.0);
vec2 centre = (id + 0.15 + 0.7 * vec2(a, b)) * 70.0;
float twinkle = 0.65 + 0.35 * sin(u_time * (0.5 + a * 1.5) + b * 6.2831);
float star = 1.0 - smoothstep(0.4, 1.0 + 1.3 * hash(id + 5.0), length(px - centre));
float alpha = star * twinkle * step(hash(id + 41.0), 0.55);

// A shooting star now and then
float slot = floor(u_time / 11.0);
float t = fract(u_time / 11.0) * 11.0;
vec2 start = vec2(0.2 + 0.6 * hash(vec2(slot, 3.0)), 0.3 * hash(vec2(slot, 7.0)));
vec2 dir = normalize(vec2(1.0, 0.45));
vec2 rel = px - start * vec2(u_width, u_height) - dir * t * 900.0;
float back = -dot(rel, dir);
float side = abs(rel.x * dir.y - rel.y * dir.x);
float trail = step(0.0, back) * max(1.0 - back / 160.0, 0.0)
            * (1.0 - smoothstep(0.5, 1.8, side)) * max(1.0 - t / 0.9, 0.0);
alpha = max(alpha, trail) * (1.0 - 0.6 * uv.y);        // fainter low down
cogl_color_out = vec4(vec3(0.9, 0.93, 1.0) * alpha, alpha);
`;

export default createEffect(
    'GdmWeatherStarsEffect', DECLARATIONS, CODE);
