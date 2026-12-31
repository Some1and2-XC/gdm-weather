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
import RainEffect from './effects/rain.js';
import SnowEffect from './effects/snow.js';
import StarsEffect from './effects/stars.js';
import SunnyEffect from './effects/sunny.js';
import Selector from './selector.js';
import {fetchEffect} from './weather.js';

const EFFECTS = {fog: FogEffect, rain: RainEffect, snow: SnowEffect,
    heat: HeatEffect, stars: StarsEffect,
    sunny: SunnyEffect,
    clouds: CloudsEffect, storm: RainEffect};

export default class GdmWeatherExtension extends Extension {
    enable() {
        // Private API: may change between GNOME releases
        this._group = Main.screenShield?._lockDialogGroup;
        if (!this._group)
            return;

        const [, contents] = this.dir.get_child('config.json').load_contents(null);
        this._config = JSON.parse(new TextDecoder().decode(contents));
        if (this._config.background)
            this._background = new Background(this._group, this._config.background,
                () => this._layer && this._setEffect(this._name));

        if (!St.Settings.get().enable_animations)
            return;

        // The background gives the shader something to draw over
        this._layer = new St.Widget({
            reactive: false,
            style: 'background-color: white;',
        });
        this._layer.add_constraint(new Clutter.BindConstraint({
            source: global.stage,
            coordinate: Clutter.BindCoordinate.SIZE,
        }));
        this._layer.hide();    // until we know the weather
        this._group.add_child(this._layer);
        this._childId = this._group.connect('child-added', () => this._raise());

        this._name = null;
        this._forecast = null;    // last result from the weather service
        this._session = null;

        const {weather, latitude, longitude, showSelector} = this._config;
        if (showSelector) {
            const modes = ['snow', 'rain', 'storm', 'fog', 'clouds', 'sunny', 'stars', 'heat', 'clear'];
            if (latitude !== null && longitude !== null)
                modes.unshift('auto');
            this._selector = new Selector(
                this._group, modes, weather, mode => this._setMode(mode));
        }
        this._setMode(weather);
    }

    // Keep the effect above the login dialog, and the button above both
    _raise() {
        this._group.set_child_above_sibling(this._layer, null);
        if (this._selector)
            this._group.set_child_above_sibling(this._selector.actor, null);
    }

    _setMode(mode) {
        this._mode = mode;
        if (mode !== 'auto') {
            this._apply(mode === 'clear' ? null : mode);
            return;
        }
        this._apply(this._forecast?.effect ?? null);
        // Contact the weather service only once it is needed
        if (!this._session) {
            this._session = new Soup.Session({timeout: 20});
            this._cancellable = new Gio.Cancellable();
            this._refresh();
        }
    }

    _apply(name) {
        if (name !== this._name)
            this._setEffect(name);
    }

    async _refresh() {
        const cancellable = this._cancellable;
        const {latitude, longitude, heatThreshold} = this._config;
        let delay = 15 * 60;
        try {
            const forecast = await fetchEffect(
                this._session, latitude, longitude, heatThreshold, cancellable);
            if (cancellable.is_cancelled())
                return;
            this._forecast = forecast;
            if (this._mode === 'auto')
                this._apply(forecast.effect);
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

    _setEffect(name) {
        this._stop();
        this._name = name;
        if (!name)
            return;

        // Heat bends the wallpaper itself; everything else draws on top
        if (name === 'heat') {
            if (!this._background)
                console.warn('gdm-weather: the heat effect needs a background image');
            for (const widget of this._background?.widgets ?? [])
                this._animate(widget, name, widget);
        } else {
            this._animate(this._layer, name, global.stage);
            this._layer.show();
        }
    }

    _animate(actor, name, sizeSource) {
        const effect = new EFFECTS[name]();
        const start = GLib.get_monotonic_time();
        let last = start;
        let drift = 0;
        const update = () => {
            const now = GLib.get_monotonic_time();
            // Forecast values (automatic mode only) times your multipliers
            const forecast = this._mode === 'auto' ? this._forecast : null;
            const wind = (forecast?.wind ?? 1) * (this._config.wind ?? 1);
            const intensity = (forecast?.intensity ?? 1) * (this._config.intensity ?? 1);
            // Accumulated, so a change in wind never makes anything jump sideways
            drift += wind * (now - last) / 1e6;
            last = now;
            effect.setFloat('u_time', (now - start) / 1e6);
            effect.setFloat('u_wind', wind);
            effect.setFloat('u_drift', drift);
            effect.setFloat('u_intensity', intensity);
            effect.setFloat('u_storm', name === 'storm' ? 1 : 0);
            effect.setFloat('u_width', sizeSource.width);
            effect.setFloat('u_height', sizeSource.height);
            effect.queue_repaint();
        };
        update();
        actor.add_effect(effect);

        const timeline = new Clutter.Timeline({actor, duration: 1000, repeat_count: -1});
        timeline.connect('new-frame', update);
        timeline.start();
        this._timelines.push(timeline);
    }

    _stop() {
        this._timelines?.forEach(t => t.stop());
        this._timelines = [];
        // Hide first: without an effect the layer is solid white
        this._layer?.hide();
        this._layer?.clear_effects();
        this._background?.widgets.forEach(w => w.clear_effects());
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
        this._stop();
        this._background?.destroy();
        this._background = null;
        if (this._childId)
            this._group.disconnect(this._childId);
        this._childId = null;
        this._layer?.destroy();
        this._layer = null;
        this._group = null;
    }
}
