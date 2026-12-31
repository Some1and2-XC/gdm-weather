# gdm-weather

Location based weather effects (snow, rain, fog) on the GDM login screen. A clear or cloudy sky draws nothing.

[gdm-weather-demo-video.webm](https://github.com/user-attachments/assets/95e74665-e93f-4304-831e-88750cb7839e)

## Support:
Made for Gnome 50 & Gnome 51 (NixOS 26.05 and 26.11).

| GNOME Shell | Expectation |
| --- | --- |
| 44 and older | Won't work, because extensions used a different module format before 45 |
| 45-47 | Effects may work, but the weather button use `orientation`, which arrived as the replacement in 48 |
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
  # weather = "auto";    # or "snow", "rain", "fog", "clear"
  # showSelector = true; # weather button, bottom-left of the login screen
  # background = "/var/lib/wallpapers/login.jpg";
};
```

Then Rebuild. GDM live reloads so no reboot needed.

| Option | Default | Meaning |
|---|---|---|
| `weather` | `"auto"` | Follow local weather, or fix one condition |
| `latitude`, `longitude` | `null` | Required when `weather = "auto"` |
| `heatThreshold` | `28` | °C at which a clear sky shows heat |
| `showSelector` | `false` | Allow changing the weather at the login screen |
| `background` | `null` | Wallpaper image for the login screen |

`background` is a quoted absolute path, read when the login screen starts. The GDM user must be able to read the file, so keep it outside your home directory.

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
  "heatThreshold":28,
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

In automatic mode, your coordinates are sent to [Open-Meteo](https://open-meteo.com/) every 15 minutes. Its free API is for non-commercial use. Coordinates in a public configuration repository are visible to anyone, so consider rounding them.

## Troubleshooting

```sh
journalctl -b | grep -iE 'gdm-weather|shader|cogl'
```

Nothing is drawn if the weather is clear, the first weather request has not succeeded, or animations are disabled.

## AI Usage
This project was written by Claude, inspired by noctalia-shell's weather widget and [this codepen](https://codepen.io/alphardex/pen/dyPorwJ).
