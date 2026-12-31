import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
uniform float u_wind;
uniform float u_intensity;
uniform float u_storm;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// One sheet of slightly slanted streaks
float rainLayer(vec2 px, float column, float speed, float len, float seed) {
    float cell = len * 6.0;
    px.x -= px.y * clamp(0.12 * u_wind, -0.45, 0.45);
    float c = floor(px.x / column);
    px.y -= mod(u_time * speed, cell * 289.0) + hash(vec2(c, seed)) * cell;
    vec2 id = vec2(c, mod(floor(px.y / cell), 289.0));
    if (hash(id + seed) > 0.55 * u_intensity)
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
vec3 colour = vec3(0.75, 0.82, 0.92) * alpha;

// Lightning, only during storms
float slot = floor(u_time / 8.0);
float since = mod(u_time, 8.0) - 1.0 - 5.0 * hash(vec2(slot, 4.0));
float flash = step(0.0, since) * exp(-since * 7.0)
            + step(0.25, since) * exp(-(since - 0.25) * 5.0) * 0.6;
flash *= u_storm * step(0.35, hash(vec2(slot, 9.0)));
float y = px.y / 40.0;
float bend = mix(hash(vec2(floor(y), slot)), hash(vec2(floor(y) + 1.0, slot)), fract(y)) - 0.5;
float x = u_width * (0.1 + 0.8 * hash(vec2(slot, 2.0))) + bend * 70.0;
float bolt = (1.0 - smoothstep(0.5, 2.5, abs(px.x - x)))
           * (1.0 - smoothstep(u_height * 0.3, u_height * 0.55, px.y));
float light = min(flash, 1.0) * (0.22 * (1.0 - 0.6 * px.y / u_height) + 0.6 * bolt);
cogl_color_out = vec4(colour + vec3(0.88, 0.9, 1.0) * light * (1.0 - alpha),
                      alpha + light * (1.0 - alpha));
`;

export default createEffect(
    'GdmWeatherRainEffect', DECLARATIONS, CODE);
