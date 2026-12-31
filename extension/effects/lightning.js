import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
`;

const CODE = `
vec2 px = cogl_tex_coord0_in.xy * vec2(u_width, u_height);

// Lightning, only during storms
float slot = floor(u_time / 8.0);
float since = mod(u_time, 8.0) - 1.0 - 5.0 * hash(vec2(slot, 4.0));
float flash = step(0.0, since) * exp(-since * 7.0)
            + step(0.25, since) * exp(-(since - 0.25) * 5.0) * 0.6;
flash *= step(0.35, hash(vec2(slot, 9.0)));
float y = px.y / 40.0;
float bend = mix(hash(vec2(floor(y), slot)), hash(vec2(floor(y) + 1.0, slot)), fract(y)) - 0.5;
float x = u_width * (0.1 + 0.8 * hash(vec2(slot, 2.0))) + bend * 70.0;
float bolt = (1.0 - smoothstep(0.5, 2.5, abs(px.x - x)))
           * (1.0 - smoothstep(u_height * 0.3, u_height * 0.55, px.y));
float light = min(flash, 1.0) * (0.22 * (1.0 - 0.6 * px.y / u_height) + 0.6 * bolt);
cogl_color_out = vec4(vec3(0.88, 0.9, 1.0) * light, light);
`;

export default createEffect(
    'GdmWeatherLightningEffect', DECLARATIONS, CODE);
