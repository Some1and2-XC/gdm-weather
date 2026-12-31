import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const LABELS = {auto: 'Automatic', snow: 'Snow', rain: 'Rain', fog: 'Fog', clear: 'Off', storm: 'Thunderstorm', clouds: 'Clouds',
    sunny: 'Sunny', stars: 'Stars', heat: 'Heat wave'};

// Button in the bottom-left corner that opens a list of weather choices
export default class Selector {
    constructor(parent, modes, current, onSelect) {
        this.actor = new St.Widget({layout_manager: new Clutter.BinLayout()});

        const column = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_expand: true,
            y_expand: true,
            x_align: Clutter.ActorAlign.START,
            y_align: Clutter.ActorAlign.END,
            style: 'margin: 24px; spacing: 6px;',
        });
        this.actor.add_child(column);

        const list = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            visible: false,
            style: 'spacing: 4px;',
        });
        column.add_child(list);

        const items = new Map();
        const mark = selected => {
            for (const [mode, item] of items)
                item.label = `${mode === selected ? '● ' : ''}${LABELS[mode]}`;
        };
        for (const mode of modes) {
            const item = new St.Button({style_class: 'button', can_focus: true});
            item.connect('clicked', () => {
                mark(mode);
                list.hide();
                onSelect(mode);
            });
            items.set(mode, item);
            list.add_child(item);
        }
        mark(current);

        const toggle = new St.Button({
            style_class: 'button',
            can_focus: true,
            accessible_name: 'Choose weather effect',
            x_align: Clutter.ActorAlign.START,
            child: new St.Icon({icon_name: 'weather-few-clouds-symbolic', icon_size: 16}),
        });
        toggle.connect('clicked', () => (list.visible = !list.visible));
        column.add_child(toggle);

        const place = () => {
            const monitor = Main.layoutManager.primaryMonitor;
            if (!monitor)
                return;
            this.actor.set_position(monitor.x, monitor.y);
            this.actor.set_size(monitor.width, monitor.height);
        };
        this._monitorsId = Main.layoutManager.connect('monitors-changed', place);
        place();
        parent.add_child(this.actor);
    }

    destroy() {
        Main.layoutManager.disconnect(this._monitorsId);
        this.actor.destroy();
    }
}
