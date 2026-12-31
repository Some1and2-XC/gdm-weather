import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import Background from './background.js';
import FogEffect from './effects/fog.js';
import HeatEffect from './effects/heat.js';
import RainEffect from './effects/rain.js';
import SnowEffect from './effects/snow.js';
import StarsEffect from './effects/stars.js';
import SunnyEffect from './effects/sunny.js';
import Selector from './selector.js';
import {fetchEffect} from './weather.js';

const EFFECTS = {fog: FogEffect, rain: RainEffect, snow: SnowEffect,
    heat: HeatEffect, stars: StarsEffect, sunny: SunnyEffect};

export default class GdmWeatherExtension extends Extension {
    enable() {
        // Private API: may change between GNOME releases
        this._group = Main.screenShield?._lockDialogGroup;
        if (!this._group)
            return;

        const [, contents] = this.dir.get_child('config.json').load_contents(null);
        this._config = JSON.parse(new TextDecoder().decode(contents));
        if (this._config.background)
            this._background = new Background(this._group, this._config.background);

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
            const modes = ['snow', 'rain', 'fog', 'sunny', 'stars', 'heat', 'clear'];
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
        this._apply(this._forecast);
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
            const name = await fetchEffect(
                this._session, latitude, longitude, heatThreshold, cancellable);
            if (cancellable.is_cancelled())
                return;
            this._forecast = name;
            if (this._mode === 'auto')
                this._apply(name);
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

        const effect = new EFFECTS[name]();
        const start = GLib.get_monotonic_time();
        const update = () => {
            effect.setFloat('u_time', (GLib.get_monotonic_time() - start) / 1e6);
            effect.setFloat('u_width', global.stage.width);
            effect.setFloat('u_height', global.stage.height);
            effect.queue_repaint();
        };
        update();
        this._layer.add_effect(effect);

        this._timeline = new Clutter.Timeline({
            actor: this._layer,
            duration: 1000,
            repeat_count: -1,
        });
        this._timeline.connect('new-frame', update);
        this._timeline.start();
        this._layer.show();
    }

    _stop() {
        this._timeline?.stop();
        this._timeline = null;
        // Hide first: without an effect the layer is solid white
        this._layer?.hide();
        this._layer?.clear_effects();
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
