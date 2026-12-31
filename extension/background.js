import Gio from 'gi://Gio';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

// One copy of the image per monitor, underneath the login dialog
export default class Background {
    constructor(parent, path, onRebuild) {
        const uri = Gio.File.new_for_path(path).get_uri();
        let widgets = [];
        this._clear = () => {
            widgets.forEach(w => w.destroy());
            widgets = [];
        };
        const build = () => {
            this._clear();
            for (const monitor of Main.layoutManager.monitors) {
                const widget = new St.Widget({
                    x: monitor.x,
                    y: monitor.y,
                    width: monitor.width,
                    height: monitor.height,
                    style: `background-image: url("${uri}"); background-size: cover;`,
                });
                parent.insert_child_at_index(widget, 0);
                widgets.push(widget);
            }
        };
        this._monitorsId = Main.layoutManager.connect('monitors-changed', () => {
            build();
            onRebuild();
        });
        this._widgets = () => widgets;
        build();
    }

    get widgets() {
        return this._widgets();
    }

    destroy() {
        Main.layoutManager.disconnect(this._monitorsId);
        this._clear();
    }
}
