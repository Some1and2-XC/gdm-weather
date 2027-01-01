import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
uniform float u_intensity;

float hash(vec2 p) {
    return fract(sin(dot(mod(p, 289.0), vec2(127.1, 311.7))) * 43758.5453);
}
uniform sampler2D tex;

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

const CODE = `
vec2 uv = cogl_tex_coord0_in.xy;
vec2 size = vec2(u_width, u_height);
vec2 p = uv * size / vec2(70.0, 28.0) + vec2(0.0, mod(u_time * 2.2, 289.0));
vec2 bend = vec2(noise(p), noise(p * 1.7 + 31.0)) - 0.5;
float strength = mix(0.2, 1.0, smoothstep(0.15, 1.0, uv.y));   // more near the ground
vec2 offset = bend * vec2(8.0, 6.0) * strength * u_intensity;  // pixels
cogl_color_out = texture2D(tex, clamp(uv + offset / size, 0.0, 1.0));
`;

export default createEffect(
    'GdmWeatherHeatEffect', DECLARATIONS, CODE);
