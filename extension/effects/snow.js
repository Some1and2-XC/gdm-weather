import {createEffect} from '../effect.js';

const DECLARATIONS = `
uniform float u_time;
uniform float u_width;
uniform float u_height;
uniform float u_drift;
uniform float u_intensity;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// One grid of falling flakes; returns their light at this pixel
float snowLayer(vec2 px, float cell, float speed, float seed) {
    px.y -= mod(u_time * speed, cell * 289.0);
    px.x -= mod(u_drift * speed * 0.35, cell * 289.0);    // wind
    float row = floor(px.y / cell);
    float column = floor(px.x / cell);
    float light = 0.0;

    // Look one cell to each side so flakes can drift widely
    for (int i = -1; i <= 1; i++) {
        vec2 id = vec2(column + float(i), mod(row, 289.0));
        vec2 key = vec2(mod(id.x, 289.0), id.y);
        float a = hash(key + seed);
        float b = hash(key + seed + 17.0);
        float c = hash(key + seed + 41.0);
        float d = hash(key + seed + 73.0);
        if (hash(key + seed + 99.0) > 0.65 * u_intensity)
            continue;

        vec2 centre = (vec2(id.x, row) + 0.25 + 0.5 * vec2(a, b)) * cell;
        // Long sweep one way and partly back
        float t = u_time * (0.15 + 0.2 * c) + d * 6.2831;
        centre.x += (sin(t) + 0.3 * sin(2.0 * t)) * cell * 0.6;

        float dist = length(px - centre);
        float r = 1.0 + 4.0 * c;                          // 2-10 px wide
        float core = 1.0 - smoothstep(r - 1.0, r + 1.0, dist);
        float glow = exp(-dist * dist / (r * r * 5.0)) * 0.45;
        glow *= 1.0 - smoothstep(cell * 0.15, cell * 0.25, dist);
        light += min(core + glow, 1.0) * (0.15 + 0.85 * d);
    }
    return light;
}
`;

const CODE = `
vec2 px = cogl_tex_coord0_in.xy * vec2(u_width, u_height);
float alpha = snowLayer(px, 130.0, 40.0, 1.0) * 0.6
            + snowLayer(px, 170.0, 55.0, 2.0) * 0.7
            + snowLayer(px, 220.0, 75.0, 3.0) * 0.85
            + snowLayer(px, 280.0, 100.0, 4.0);
alpha = min(alpha, 0.9);
cogl_color_out = vec4(alpha);                   // premultiplied white
`;

export default createEffect(
    'GdmWeatherSnowEffect', DECLARATIONS, CODE);
