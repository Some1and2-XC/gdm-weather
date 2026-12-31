{ config, lib, pkgs, ... }:
let
  cfg = config.services.gdm-weather;
  uuid = "gdm-weather@local";
  supportedVersions = [ "48", "49", "50", "51" ];
  detectedVersion = lib.versions.major pkgs.gnome-shell.version;
  metadata = pkgs.writeText "metadata.json" (builtins.toJSON (
    builtins.fromJSON (builtins.readFile ./extension/metadata.json)
    // { "shell-version" = [ cfg.gnomeShellVersion ]; }
  ));
  settings = pkgs.writeText "gdm-weather.json" (builtins.toJSON {
    inherit (cfg) weather latitude longitude showSelector background;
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
      type = lib.types.enum [ "auto" "snow" "rain" "fog" "clear" ];
      default = "auto";
      description = "Follow the local weather, or always show one condition.";
    };
    latitude = lib.mkOption {
      type = lib.types.nullOr lib.types.float;
      default = null;
    };
    longitude = lib.mkOption {
      type = lib.types.nullOr lib.types.float;
      default = null;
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
