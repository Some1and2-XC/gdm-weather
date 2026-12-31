import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import Background from './background.js';
import CloudsEffect from './effects/clouds.js';
import FogEffect from './effects/fog.js';
import HeatEffect from './effects/heat.js';
import LightningEffect from './effects/lightning.js';
import RainEffect from './effects/rain.js';
import SnowEffect from './effects/snow.js';
import StarsEffect from './effects/stars.js';
import SunnyEffect from './effects/sunny.js';
import Selector from './selector.js';
import {fetchApi, fetchEffect, fetchLocation} from './weather.js';

const EFFECTS = {stars: StarsEffect, sunny: SunnyEffect, clouds: CloudsEffect,
    fog: FogEffect, snow: SnowEffect, rain: RainEffect,
    lightning: LightningEffect, heat: HeatEffect};
// Bottom to top. Heat is not listed: it bends the wallpaper underneath.
const ORDER = ['stars', 'sunny', 'clouds', 'fog', 'snow', 'rain', 'lightning'];
// Single words that stand for a set of effects
const PRESETS = {clear: [], storm: ['clouds', 'rain', 'lightning']};

export default class GdmWeatherExtension extends Extension {
    enable() {
        // Private API: may change between GNOME releases
        this._group = Main.screenShield?._lockDialogGroup;
        if (!this._group)
            return;

        const [, contents] = this.dir.get_child('config.json').load_contents(null);
        this._config = JSON.parse(new TextDecoder().decode(contents));
        this._active = new Map();    // effect name -> its actors and timelines
        if (this._config.background) {
            this._background = new Background(this._group, this._config.background, () => {
                // The wallpaper widgets were replaced, so redo the heat effect
                if (this._active.has('heat')) {
                    this._remove('heat');
                    this._update();
                }
            });
        }

        if (!St.Settings.get().enable_animations)
            return;

        this._childId = this._group.connect('child-added', () => this._raise());
        this._forecast = null;    // last result from the weather service
        this._session = null;
        this._location = null;    // filled in by autoLocation

        const {weather, latitude, longitude, showSelector, apiUrl, autoLocation} = this._config;
        const hasAuto = !!(apiUrl || autoLocation || (latitude !== null && longitude !== null));
        // null means automatic; otherwise the set of effects chosen
        this._manual = weather === 'auto' ? null
            : new Set(Array.isArray(weather) ? weather : PRESETS[weather] ?? [weather]);

        if (showSelector) {
            this._selector = new Selector(
                this._group, hasAuto,
                () => this._toggleAuto(), name => this._toggle(name));
        }
        this._update();
    }

    _current() {
        return new Set(this._manual ?? this._forecast?.effects ?? []);
    }

    _toggleAuto() {
        // Unticking Automatic keeps whatever is on screen
        this._manual = this._manual ? null : this._current();
        this._update();
    }

    _toggle(name) {
        const chosen = this._current();
        if (!chosen.delete(name))
            chosen.add(name);
        this._manual = chosen;
        this._update();
    }

    // Start and stop only what changed, so other effects carry on undisturbed
    _update() {
        const wanted = this._current();
        for (const name of this._active.keys()) {
            if (!wanted.has(name))
                this._remove(name);
        }
        for (const name of wanted) {
            if (!this._active.has(name))
                this._add(name);
        }
        this._raise();
        this._selector?.update(!this._manual, wanted);

        // Contact the weather service only once it is needed
        if (!this._manual && !this._session) {
            this._session = new Soup.Session({timeout: 20});
            this._cancellable = new Gio.Cancellable();
            this._refresh();
        }
    }

    _add(name) {
        const entry = {timelines: [], widgets: [], bent: []};
        if (name === 'heat') {
            if (!this._background)
                console.warn('gdm-weather: the heat effect needs a background image');
            for (const widget of this._background?.widgets ?? []) {
                entry.timelines.push(this._animate(widget, name, widget));
                entry.bent.push(widget);
            }
        } else {
            const widget = new St.Widget({reactive: false, style: 'background-color: white;'});
            widget.add_constraint(new Clutter.BindConstraint({
                source: global.stage,
                coordinate: Clutter.BindCoordinate.SIZE,
            }));
            entry.timelines.push(this._animate(widget, name, global.stage));
            entry.widgets.push(widget);
        }
        this._active.set(name, entry);
        entry.widgets.forEach(widget => this._group.add_child(widget));
        entry.timelines.forEach(timeline => timeline.start());
    }

    _remove(name) {
        const {timelines, widgets, bent} = this._active.get(name);
        timelines.forEach(timeline => timeline.stop());
        widgets.forEach(widget => widget.destroy());
        // Background widgets may already be gone after a monitor change
        const current = this._background?.widgets ?? [];
        bent.filter(w => current.includes(w)).forEach(w => w.clear_effects());
        this._active.delete(name);
    }

    // Keep the layers in order above the login dialog, and the button on top
    _raise() {
        const actors = ORDER.flatMap(name => this._active.get(name)?.widgets ?? []);
        if (this._selector)
            actors.push(this._selector.actor);
        for (const actor of actors) {
            if (actor.get_parent() === this._group)
                this._group.set_child_above_sibling(actor, null);
        }
    }

    async _refresh() {
        const cancellable = this._cancellable;
        const {apiUrl, apiRefreshSeconds} = this._config;
        let delay = apiUrl ? apiRefreshSeconds ?? 60 : 15 * 60;
        try {
            const forecast = apiUrl
                ? await fetchApi(this._session, apiUrl, cancellable)
                : await this._localForecast(cancellable);
            if (cancellable.is_cancelled())
                return;
            this._forecast = forecast;
            this._update();
        } catch (e) {
            if (cancellable.is_cancelled())
                return;
            console.warn(`gdm-weather: ${e.message}`);
            delay = 30;    // the network may not be up yet at boot
        }
        this._retryId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, delay, () => {
            this._retryId = null;
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    async _localForecast(cancellable) {
        const {latitude, longitude, heatThreshold, autoLocation} = this._config;
        if (autoLocation && !this._location) {
            try {
                this._location = await fetchLocation(this._session, cancellable);
            } catch (e) {
                // Fall back to configured coordinates, if there are any
                if (latitude === null || longitude === null)
                    throw e;
                console.warn(`gdm-weather: ${e.message}`);
            }
        }
        const place = this._location ?? {latitude, longitude};
        return fetchEffect(this._session, place.latitude, place.longitude,
            heatThreshold, cancellable);
    }

    _animate(actor, name, sizeSource) {
        const effect = new EFFECTS[name]();
        const start = GLib.get_monotonic_time();
        let last = start;
        let drift = 0;
        const update = () => {
            const now = GLib.get_monotonic_time();
            // Forecast values (automatic mode only) times your multipliers
            const forecast = this._manual ? null : this._forecast;
            const wind = (forecast?.wind ?? 1) * (this._config.wind ?? 1);
            const intensity = (forecast?.intensity ?? 1) * (this._config.intensity ?? 1);
            // Accumulated, so a change in wind never makes anything jump sideways
            drift += wind * (now - last) / 1e6;
            last = now;
            effect.setFloat('u_time', (now - start) / 1e6);
            effect.setFloat('u_wind', wind);
            effect.setFloat('u_drift', drift);
            effect.setFloat('u_intensity', intensity);
            effect.setFloat('u_width', sizeSource.width);
            effect.setFloat('u_height', sizeSource.height);
            effect.queue_repaint();
        };
        update();
        actor.add_effect(effect);

        const timeline = new Clutter.Timeline({actor, duration: 1000, repeat_count: -1});
        timeline.connect('new-frame', update);
        return timeline;
    }

    disable() {
        this._cancellable?.cancel();
        this._cancellable = null;
        this._session = null;
        if (this._retryId)
            GLib.source_remove(this._retryId);
        this._retryId = null;
        this._selector?.destroy();
        this._selector = null;
        for (const name of [...this._active?.keys() ?? []])
            this._remove(name);
        this._background?.destroy();
        this._background = null;
        if (this._childId)
            this._group.disconnect(this._childId);
        this._childId = null;
        this._group = null;
    }
}
