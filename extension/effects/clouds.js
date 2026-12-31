import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
uniform float u_drift;
uniform float u_intensity;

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
vec2 p = uv * vec2(u_width / u_height, 1.0) * vec2(2.2, 4.5);
float shape = clouds(p - vec2(u_drift * 0.03, 0.0)) * 0.7
            + clouds(p * 2.0 - vec2(u_drift * 0.09, 3.0)) * 0.3;
float cover = smoothstep(0.55 - 0.1 * u_intensity, 0.75, shape);
float alpha = min(cover * 0.45 * u_intensity, 0.7) * (1.0 - smoothstep(0.25, 0.75, uv.y));
cogl_color_out = vec4(vec3(0.8, 0.83, 0.87) * alpha, alpha);
`;

export default createEffect(
    'GdmWeatherCloudsEffect', DECLARATIONS, CODE);
