import { config } from "../../package.json";

export function registerPrefs() {
  Zotero.PreferencePanes.register({
    pluginID: config.addonID,
    src: `chrome://${config.addonRef}/content/preferences.xhtml`,
    label: config.addonName,
    image: `chrome://${config.addonRef}/content/icons/favicon.png`,
  });
}

export function onPrefsLoad(_data: { window: Window }) {
  // Preferences are bound via XHTML preference attributes.
}
