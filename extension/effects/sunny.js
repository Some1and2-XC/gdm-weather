import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
uniform float u_intensity;
`;

const CODE = `
vec2 px = cogl_tex_coord0_in.xy * vec2(u_width, u_height);
vec2 d = px - vec2(u_width * 0.9, -u_height * 0.08);   // sun just off screen
float dist = length(d) / u_height;
float angle = atan(d.y, d.x);
float rays = 0.5 + 0.25 * sin(angle * 17.0 + u_time * 0.20)
                 + 0.25 * sin(angle * 29.0 - u_time * 0.13);
float alpha = exp(-dist * 2.8) * 0.65 + rays * rays * exp(-dist * 1.1) * 0.22;
alpha = min(alpha * u_intensity, 0.85);
cogl_color_out = vec4(vec3(1.0, 0.87, 0.58) * alpha, alpha);
`;

export default createEffect(
    'GdmWeatherSunnyEffect', DECLARATIONS, CODE);
