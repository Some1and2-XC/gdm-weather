import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

// WMO weather codes to effect names; null means draw nothing
export function effectFor(current, heatThreshold) {
    const code = current.weather_code;
    if (code === 45 || code === 48)
        return 'fog';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86)
        return 'snow';
    if (code >= 95)
        return 'storm';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82))
        return 'rain';
    if (code > 2)
        return 'clouds';
    if (current.temperature_2m >= heatThreshold)
        return 'heat';
    return current.is_day ? 'sunny' : 'stars';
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
                        effect: effectFor(now, heatThreshold),
                        intensity: intensityFor(now.weather_code),
                        wind: windFor(now.wind_speed_10m, now.wind_direction_10m),
                    });
                } catch (e) {
                    reject(e);
                }
            });
    });
}
