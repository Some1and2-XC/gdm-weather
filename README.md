# gdm-weather

Location based weather effects (snow, rain, lightning, clouds, fog, sun, stars, heat) on the GDM login screen. Effects are layered, so a thunderstorm shows clouds, rain and lightning together.

[gdm-weather-demo-video.webm](https://github.com/user-attachments/assets/95e74665-e93f-4304-831e-88750cb7839e)

## Support:
Made for Gnome 50 & Gnome 51 (NixOS 26.05 and 26.11).

| GNOME Shell | Expectation |
| --- | --- |
| 44 and older | Won't work, because extensions used a different module format before 45 |
| 45-47 | Effects may work, but the weather button uses `orientation`, which arrived as the replacement in 48 |
| 48-49 | Likely to work |
| 50-51 | Tested and working |


## Install (NixOS)

Add the flake input:

```nix
gdm-weather.url = "github:Some1and2-xc/gdm-weather";
```

Then add `inputs.gdm-weather.nixosModules.default` to your system's modules.

Example Flake Setup:
```nix

{
  inputs = {
    nixpkgs.url = "...";
    gdm-weather.url = "github:Some1and2-xc/gdm-weather";
  };
  outputs = { self, nixpkgs, gdm-weather, ... } @ inputs: {
    nixosConfigurations.yourhostname = nixpkgs.lib.nixosSystem {
      modules = [
        ./configuration.nix
        inputs.gdm-weather.nixosModules.default
      ];
    };
  };
}
```

with the service configured elsewhere.

## Configure

```nix
services.gdm-weather = {
  latitude = 51.51;      # your location
  longitude = -0.13;
  # autoLocation = true; # or look the location up instead
  # apiUrl = "http://localhost:8000/weather.json";
  # weather = "auto";    # or a fixed condition, see below
  # showSelector = true; # weather button, bottom-left of the login screen
  # background = "/var/lib/wallpapers/login.jpg";
};
```

Then Rebuild. GDM live reloads so no reboot needed.

| Option | Default | Meaning |
|---|---|---|
| `weather` | `"auto"` | `"auto"`, one effect, `"storm"`, `"clear"` (none), or a list such as `[ "clouds" "snow" ]` |
| `latitude`, `longitude` | `null` | Your location |
| `autoLocation` | `false` | Find the location from your public IP address |
| `apiUrl` | `null` | Your own endpoint, used instead of the weather service |
| `apiRefreshSeconds` | `60` | How often to ask `apiUrl` |
| `wind` | `1` | Wind multiplier |
| `intensity` | `1` | Strength multiplier |
| `heatThreshold` | `28` | °C at which a clear sky shows heat |
| `showSelector` | `false` | Checkboxes for the effects on the login screen |
| `background` | `null` | Wallpaper image for the login screen |

The effects are `sunny`, `stars`, `clouds`, `fog`, `snow`, `rain`, `lightning` and `heat`.

Automatic mode (`weather = "auto"`) needs `apiUrl`, `autoLocation`, or both coordinates.

`background` is a quoted absolute path, read when the login screen starts. The GDM user must be able to read the file, so keep it outside your home directory. The heat effect bends this image, so it needs `background` to be set.

## API

Set `apiUrl` to control the effects yourself. The login screen sends a `GET` request and expects JSON like this:

```json
{ "effects": ["clouds", "rain"], "wind": 1.0, "intensity": 1.5 }
```

`effects` is required, and `[]` draws nothing. `wind` (-3 to 3, positive blows right) and `intensity` (0 to 2) are optional. Unknown effect names are ignored. The `wind` and `intensity` options still multiply these values.

To try it, save that JSON as `weather.json`, set `apiUrl = "http://localhost:8000/weather.json";`, and run this in the same folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Edit the file and the screen follows at the next refresh. The URL ends up in the world-readable Nix store, so don't put secrets in it.

## Other distributions

**1. Copy the extension files**

Copy everything from `extension/*` into `/usr/share/gnome-shell/extensions/gdm-weather@local/`.

**2. Add your settings**

In that same folder, create `config.json`:

```json
{
  "weather": "auto",
  "latitude": 51.51,
  "longitude": -0.13,
  "autoLocation": false,
  "apiUrl": null,
  "apiRefreshSeconds": 60,
  "wind": 1,
  "intensity": 1,
  "heatThreshold": 28,
  "showSelector": false,
  "background": null
}
```

**3. Turn it on**

Create `/etc/dconf/db/gdm.d/90-gdm-weather` containing:

```ini
[org/gnome/shell]
enabled-extensions=['gdm-weather@local']
```

**4. Ubuntu only**

Copy `/usr/share/dconf/profile/gdm` to `/etc/dconf/profile/gdm`. In the copy, add this line directly below `user-db:user`:

```
system-db:gdm
```

**5. Apply**

Run `sudo dconf update`.

**6. Getting Help**

If you run into any issues at all, please feel free to open a github issue. I would be happy to provide
install steps for more distros + gnome versions :)

## Privacy

In automatic mode, your coordinates are sent to [Open-Meteo](https://open-meteo.com/) every 15 minutes. Its free API is for non-commercial use. With `autoLocation`, [ipwho.is](https://ipwhois.io/docs) also sees your IP address when the login screen starts. It can be wrong, especially behind a VPN. With `apiUrl`, neither service is contacted.

Coordinates in a public configuration repository are visible to anyone, so consider using approximate ones.

## Troubleshooting

```sh
journalctl -b | grep -iE 'gdm-weather|shader|cogl'
```

Nothing is drawn if no effects are selected, the first request has not succeeded, or animations are disabled.

## AI Usage
This project was written by Claude, inspired by noctalia-shell's weather widget and [this codepen](https://codepen.io/alphardex/pen/dyPorwJ).
