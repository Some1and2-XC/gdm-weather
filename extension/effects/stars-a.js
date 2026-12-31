import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;

float hash(vec2 p) {
    return fract(sin(dot(mod(p, 289.0), vec2(127.1, 311.7))) * 43758.5453);
}

float flicker(float x) {
    float i = floor(x);
    float f = fract(x);
    return mix(hash(vec2(i, 11.0)), hash(vec2(i + 1.0, 11.0)), f * f * (3.0 - 2.0 * f));
}
`;

const CODE = `
vec2 uv = cogl_tex_coord0_in.xy;
vec2 px = uv * vec2(u_width, u_height);
vec2 id = floor(px / 90.0);
float a = hash(id);
float b = hash(id + 17.0);
vec2 d = px - (id + 0.25 + 0.5 * vec2(a, b)) * 90.0;

// Two uneven rhythms, like starlight through moving air
float t = flicker(u_time * (1.0 + 1.0 * a) + b * 100.0) * 0.6
        + flicker(u_time * 3.0 + a * 57.0) * 0.4;
float bright = 0.2 + 1.3 * t * t;
float radius = 0.8 + 1.2 * hash(id + 5.0);
float light = 1.0 - smoothstep(0.3, radius + 0.4 * t, length(d));

// Astigmatism: light smears along one axis, with a fainter cross streak
const float AXIS = 0.0;                              // radians from horizontal
vec2 q = vec2(d.x * cos(AXIS) + d.y * sin(AXIS), d.y * cos(AXIS) - d.x * sin(AXIS));
float flare = exp(-q.y * q.y / 0.9 - abs(q.x) / 7.0) * 0.6
            + exp(-q.x * q.x / 0.9 - abs(q.y) / 3.5) * 0.25
            + exp(-q.x * q.x / 70.0 - q.y * q.y / 10.0) * 0.3;
light = max(light, flare * (1.0 - smoothstep(14.0, 21.0, length(d))));
float alpha = min(light * bright, 1.0) * step(hash(id + 41.0), 0.55);
vec3 colour = mix(vec3(0.72, 0.83, 1.0), vec3(1.0, 0.92, 0.78), flicker(u_time * 0.5 + a * 90.0));

// A shooting star now and then
float slot = floor(u_time / 11.0);
float age = fract(u_time / 11.0) * 11.0;
vec2 start = vec2(0.2 + 0.6 * hash(vec2(slot, 3.0)), 0.3 * hash(vec2(slot, 7.0)));
vec2 dir = normalize(vec2(1.0, 0.45));
vec2 rel = px - start * vec2(u_width, u_height) - dir * age * 900.0;
float back = -dot(rel, dir);
float side = abs(rel.x * dir.y - rel.y * dir.x);
float trail = step(0.0, back) * max(1.0 - back / 160.0, 0.0)
            * (1.0 - smoothstep(0.5, 1.8, side)) * max(1.0 - age / 0.9, 0.0);
alpha = max(alpha, trail) * (1.0 - 0.6 * uv.y);        // fainter low down
cogl_color_out = vec4(colour * alpha, alpha);
`;

export default createEffect(
    'GdmWeatherStarsAEffect', DECLARATIONS, CODE);
