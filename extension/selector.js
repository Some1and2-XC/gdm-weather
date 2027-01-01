import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const LABELS = {auto: 'Automatic', sunny: 'Sunny', stars: 'Stars', clouds: 'Clouds',
    fog: 'Fog', snow: 'Snow', rain: 'Rain', lightning: 'Lightning', heat: 'Heat wave'};

// Button in the bottom-left corner that opens a list of checkboxes
export default class Selector {
    constructor(parent, hasAuto, onAuto, onToggle) {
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

        this._items = new Map();
        for (const name of Object.keys(LABELS)) {
            if (name === 'auto' && !hasAuto)
                continue;
            const item = new St.Button({style_class: 'button', can_focus: true});
            item.connect('clicked', () => (name === 'auto' ? onAuto() : onToggle(name)));
            this._items.set(name, item);
            list.add_child(item);
        }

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

    update(auto, active) {
        for (const [name, item] of this._items) {
            const ticked = name === 'auto' ? auto : active.has(name);
            item.label = `${ticked ? '☑' : '☐'}  ${LABELS[name]}`;
        }
    }

    destroy() {
        Main.layoutManager.disconnect(this._monitorsId);
        this.actor.destroy();
    }
}
