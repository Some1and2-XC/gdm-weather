import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
`;

const CODE = `
vec2 uv = cogl_tex_coord0_in.xy;
float low = smoothstep(0.25, 1.0, uv.y);
float warp = sin(uv.x * 23.0 + u_time * 1.3) * 0.6 + sin(uv.x * 57.0 - u_time * 2.1) * 0.3;
float wave = sin(uv.y * 90.0 + u_time * 3.0 + warp * 3.0);
float shimmer = pow(max(wave, 0.0), 6.0) * low * (0.6 + 0.4 * sin(uv.x * 9.0 + u_time * 0.4));
float tint = low * low * 0.30 + 0.05;
float alpha = tint + shimmer * 0.12;
vec3 colour = vec3(1.0, 0.48, 0.12) * tint + vec3(1.0, 0.85, 0.6) * shimmer * 0.12;
cogl_color_out = vec4(colour, alpha);
`;

export default createEffect(
    'GdmWeatherHeatEffect', DECLARATIONS, CODE);
