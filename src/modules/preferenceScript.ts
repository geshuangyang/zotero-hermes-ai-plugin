import { config } from "../../package.json";
import { checkHermes } from "./hermesDoctor";
import { getString } from "../utils/locale";
import { setPref } from "../utils/prefs";

export function registerPrefs() {
  Zotero.PreferencePanes.register({
    pluginID: config.addonID,
    src: `chrome://${config.addonRef}/content/preferences.xhtml`,
    label: config.addonName,
    image: `chrome://${config.addonRef}/content/icons/favicon.png`,
  });
}

export function onPrefsLoad(data: { window: Window }) {
  const doc = data.window.document;
  const btn = doc.getElementById(
    `zotero-prefpane-${config.addonRef}-testHermes`,
  );
  const status = doc.getElementById(
    `zotero-prefpane-${config.addonRef}-testHermesStatus`,
  );
  if (!btn || btn.getAttribute("data-ym-bound") === "1") return;
  btn.setAttribute("data-ym-bound", "1");

  btn.addEventListener("click", () => {
    void (async () => {
      if (status) status.textContent = "…";
      const result = await checkHermes();
      if (result.ok && result.resolvedPath) {
        if (result.resolvedPath.includes("/")) {
          setPref("hermesPath", result.resolvedPath);
          const input = doc.getElementById(
            `zotero-prefpane-${config.addonRef}-hermesPath`,
          ) as HTMLInputElement | null;
          if (input) input.value = result.resolvedPath;
        }
        if (status) {
          status.textContent = getString("pref-test-hermes-ok", {
            args: { path: result.resolvedPath },
          });
        }
      } else if (status) {
        status.textContent = getString("pref-test-hermes-fail", {
          args: { detail: result.detail || result.code },
        });
      }
    })();
  });
}
