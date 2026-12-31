import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

// WMO weather codes to effect names; null means draw nothing
export function effectFor(current, heatThreshold) {
    const code = current.weather_code;
    if (code === 45 || code === 48)
        return 'fog';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86)
        return 'snow';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95)
        return 'rain';
    if (code > 2)
        return null;    // overcast
    if (current.temperature_2m >= heatThreshold)
        return 'heat';
    return current.is_day ? 'sunny' : 'stars';
}

export function fetchEffect(session, latitude, longitude, heatThreshold, cancellable) {
    const message = Soup.Message.new('GET',
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${latitude}&longitude=${longitude}&current=weather_code,temperature_2m,is_day`);

    return new Promise((resolve, reject) => {
        session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable,
            (source, result) => {
                try {
                    const bytes = source.send_and_read_finish(result);
                    if (message.get_status() !== Soup.Status.OK)
                        throw new Error(`HTTP ${message.get_status()}`);
                    const data = JSON.parse(new TextDecoder().decode(bytes.get_data()));
                    resolve(effectFor(data.current, heatThreshold));
                } catch (e) {
                    reject(e);
                }
            });
    });
}
