import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

// Every effect that fits the current conditions (WMO weather codes)
export function effectsFor(current, heatThreshold) {
    const code = current.weather_code;
    const fog = code === 45 || code === 48;
    const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
    const rain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
    const effects = [];
    if (code <= 2) {
        effects.push(current.is_day ? 'sunny' : 'stars');
        if (current.temperature_2m >= heatThreshold)
            effects.push('heat');
    }
    if (code >= 2 && !fog)
        effects.push('clouds');
    if (fog)
        effects.push('fog');
    if (snow)
        effects.push('snow');
    if (rain)
        effects.push('rain');
    if (code >= 95)
        effects.push('lightning');
    return effects;
}

// How hard it is raining or snowing, going by the weather code
function intensityFor(code) {
    if ([51, 53, 56, 61, 66, 71, 77, 80, 85].includes(code))
        return 0.6;
    if ([65, 67, 75, 82, 86, 99].includes(code))
        return 1.5;
    return 1;
}

// 15 km/h counts as 1; positive blows to the right (from the west)
function windFor(speed, direction) {
    const strength = Math.min(Math.max(speed / 15, 0.3), 3);
    return Math.sin(direction * Math.PI / 180) > 0 ? -strength : strength;
}

function getJson(session, url, cancellable) {
    const message = Soup.Message.new('GET', url);
    if (!message)
        return Promise.reject(new Error(`invalid URL: ${url}`));

    return new Promise((resolve, reject) => {
        session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable,
            (source, result) => {
                try {
                    const bytes = source.send_and_read_finish(result);
                    if (message.get_status() !== Soup.Status.OK)
                        throw new Error(`HTTP ${message.get_status()} from ${message.get_uri().get_host()}`);
                    resolve(JSON.parse(new TextDecoder().decode(bytes.get_data())));
                } catch (e) {
                    reject(e);
                }
            });
    });
}

// Approximate location of this network's public IP address
export async function fetchLocation(session, cancellable) {
    const data = await getJson(session, 'https://ipwho.is/', cancellable);
    if (data.success === false || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude))
        throw new Error('location lookup failed');
    return {latitude: data.latitude, longitude: data.longitude};
}

export async function fetchEffect(session, latitude, longitude, heatThreshold, cancellable) {
    const data = await getJson(session,
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${latitude}&longitude=${longitude}` +
        '&current=weather_code,temperature_2m,is_day,wind_speed_10m,wind_direction_10m',
        cancellable);
    const now = data.current;
    return {
        effects: effectsFor(now, heatThreshold),
        intensity: intensityFor(now.weather_code),
        wind: windFor(now.wind_speed_10m, now.wind_direction_10m),
    };
}

// Your own endpoint: {"effects": ["rain"], "wind": 1, "intensity": 1}
export function parseApi(data) {
    if (!Array.isArray(data?.effects))
        throw new Error('the API reply needs an "effects" list');
    const known = ['sunny', 'stars', 'clouds', 'fog', 'snow', 'rain', 'lightning', 'heat'];
    const number = (value, min, max) =>
        Number.isFinite(value) ? Math.min(Math.max(value, min), max) : 1;
    return {
        effects: data.effects.filter(name => known.includes(name)),
        wind: number(data.wind, -3, 3),
        intensity: number(data.intensity, 0, 2),
    };
}

export async function fetchApi(session, url, cancellable) {
    return parseApi(await getJson(session, url, cancellable));
}
