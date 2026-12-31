{ config, lib, pkgs, ... }:
let
  cfg = config.services.gdm-weather;
  uuid = "gdm-weather@local";
  supportedVersions = [ "48" "49" "50" "51" ];
  detectedVersion = lib.versions.major pkgs.gnome-shell.version;
  metadata = pkgs.writeText "metadata.json" (builtins.toJSON (
    builtins.fromJSON (builtins.readFile ./extension/metadata.json)
    // { "shell-version" = [ cfg.gnomeShellVersion ]; }
  ));
  settings = pkgs.writeText "gdm-weather.json" (builtins.toJSON {
    inherit (cfg) weather latitude longitude showSelector background heatThreshold wind intensity;
  });
  gdm-weather = pkgs.runCommandLocal "gnome-shell-extension-gdm-weather" { } ''
    dir=$out/share/gnome-shell/extensions/${uuid}
    mkdir -p $dir
    cp -r ${./extension}/. $dir/
    cp ${settings} $dir/config.json
    install -m644 ${metadata} $dir/metadata.json
  '';
in
{
  options.services.gdm-weather = {
    gnomeShellVersion = lib.mkOption {
      type = lib.types.str;
      default = detectedVersion;
      defaultText = lib.literalExpression "major version of pkgs.gnome-shell";
      example = "51";
      description = "GNOME Shell major version to build the extension for.";
    };
    weather = lib.mkOption {
      type = let
        layers = [ "sunny" "stars" "clouds" "fog" "snow" "rain" "lightning" "heat" ];
      in lib.types.either
        (lib.types.enum (layers ++ [ "auto" "storm" "clear" ]))
        (lib.types.listOf (lib.types.enum layers));
      default = "auto";
      example = [ "clouds" "rain" ];
      description = "Follow the local weather, or always show these effects.";
    };
    latitude = lib.mkOption {
      type = lib.types.nullOr lib.types.float;
      default = null;
    };
    longitude = lib.mkOption {
      type = lib.types.nullOr lib.types.float;
      default = null;
    };
    heatThreshold = lib.mkOption {
      type = lib.types.number;
      default = 28;
      description = "Temperature in °C at which a clear sky becomes a heat wave.";
    };
    wind = lib.mkOption {
      type = lib.types.number;
      default = 1;
      description = "Multiplier for wind: 0 is still, 2 is twice as windy.";
    };
    intensity = lib.mkOption {
      type = lib.types.number;
      default = 1;
      description = "Multiplier for how heavy or strong effects look.";
    };
    showSelector = lib.mkEnableOption "the weather button on the login screen";
    background = lib.mkOption {
      type = lib.types.nullOr (lib.types.strMatching "/.*");
      default = null;
      example = "/var/lib/wallpapers/login.jpg";
      description = "Absolute path to the wallpaper, readable by the GDM user.";
    };
  };

  config = {
    warnings =
      lib.optional (!lib.elem cfg.gnomeShellVersion supportedVersions)
        "services.gdm-weather: Unsupported version of GNOME Shell ${cfg.gnomeShellVersion}; it may or may not work."
      ++ lib.optional (cfg.gnomeShellVersion != detectedVersion)
        "services.gdm-weather: gnomeShellVersion is ${cfg.gnomeShellVersion} but nixpkgs provides ${detectedVersion}; the extension may not load.";

    assertions = [{
      assertion = cfg.weather != "auto" || (cfg.latitude != null && cfg.longitude != null);
      message = "services.gdm-weather: weather = \"auto\" needs latitude and longitude";
    }];

    environment.systemPackages = [ gdm-weather ];

    programs.dconf.profiles.gdm.databases = [
      { settings."org/gnome/shell".enabled-extensions = [ uuid ]; }
    ];
  };
}
