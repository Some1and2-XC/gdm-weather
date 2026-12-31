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

export function fetchEffect(session, latitude, longitude, heatThreshold, cancellable) {
    const message = Soup.Message.new('GET',
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${latitude}&longitude=${longitude}&current=weather_code,temperature_2m,is_day` +
        ',wind_speed_10m,wind_direction_10m');

    return new Promise((resolve, reject) => {
        session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable,
            (source, result) => {
                try {
                    const bytes = source.send_and_read_finish(result);
                    if (message.get_status() !== Soup.Status.OK)
                        throw new Error(`HTTP ${message.get_status()}`);
                    const data = JSON.parse(new TextDecoder().decode(bytes.get_data()));
                    const now = data.current;
                    resolve({
                        effects: effectsFor(now, heatThreshold),
                        intensity: intensityFor(now.weather_code),
                        wind: windFor(now.wind_speed_10m, now.wind_direction_10m),
                    });
                } catch (e) {
                    reject(e);
                }
            });
    });
}
