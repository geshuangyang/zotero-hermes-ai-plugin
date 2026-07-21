/** Load chrome:// script bundles with globals Mermaid/KaTeX need (console, Zotero, …). */

type LoadTarget = Record<string, unknown>;

function ensureBundleGlobals(target: LoadTarget): LoadTarget {
  if (!target.Zotero) target.Zotero = Zotero;
  if (!target.Services) target.Services = Services;
  if (!target.console) {
    target.console =
      typeof console !== "undefined"
        ? console
        : {
            log: (...args: unknown[]) => Zotero.debug(String(args[0] ?? "")),
            warn: (...args: unknown[]) =>
              Zotero.debug(`[warn] ${String(args[0] ?? "")}`),
            error: (...args: unknown[]) =>
              Zotero.debug(`[error] ${String(args[0] ?? "")}`),
            info: (...args: unknown[]) => Zotero.debug(String(args[0] ?? "")),
          };
  }
  return target;
}

export function getBundleLoadTarget(): LoadTarget {
  return ensureBundleGlobals(
    (typeof _globalThis !== "undefined" ? _globalThis : globalThis) as LoadTarget,
  );
}

export function loadChromeSubScript(
  url: string,
  contextWindow?: Window | null,
): void {
  const candidates = [contextWindow, Zotero.getMainWindow()].filter(
    (w): w is Window => !!w,
  );

  for (const win of candidates) {
    try {
      Services.scriptloader.loadSubScript(url, win);
      return;
    } catch {
      // Try next target.
    }
  }

  Services.scriptloader.loadSubScript(url, getBundleLoadTarget());
}
