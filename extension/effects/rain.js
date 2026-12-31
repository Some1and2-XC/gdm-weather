import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
uniform float u_wind;
uniform float u_intensity;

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
// Extra sheets for heavy rain: none at 1, double weight at 2
float heavy = clamp((u_intensity - 1.0) * 2.0, 0.0, 2.0);
alpha += heavy * (rainLayer(px, 9.0, 750.0, 22.0, 4.0) * 0.22
                + rainLayer(px, 13.0, 950.0, 34.0, 5.0) * 0.25
                + rainLayer(px, 19.0, 1200.0, 48.0, 6.0) * 0.28);
alpha = min(alpha, 0.75);
vec3 colour = vec3(0.75, 0.82, 0.92) * alpha;

cogl_color_out = vec4(colour, alpha);
`;

export default createEffect(
    'GdmWeatherRainEffect', DECLARATIONS, CODE);
