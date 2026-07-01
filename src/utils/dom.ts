const HTML_NS = "http://www.w3.org/1999/xhtml";

/** Create an HTML element in the given document */
export function createHtmlElement(
  doc: Document,
  tag: string,
  _context?: Node | null,
): HTMLElement {
  if (doc.createElementNS) {
    return doc.createElementNS(HTML_NS, tag) as HTMLElement;
  }
  return doc.createElement(tag);
}

/** Resolve the Zotero chrome window that owns a reader instance */
export function getMainWindowFromReader(reader: any): Window | null {
  if (!reader) return null;

  const direct = [reader._window, reader.window];
  for (const win of direct) {
    if (isZoteroMainWindow(win)) return win;
  }

  let frame: any = reader._iframeWindow ?? null;
  for (let depth = 0; frame && depth < 10; depth++) {
    if (isZoteroMainWindow(frame)) return frame as Window;
    for (const win of Zotero.getMainWindows()) {
      if (frame === win) return win;
    }
    const parent = frame.parent as Window | null | undefined;
    frame = !parent || parent === frame ? null : parent;
  }

  return null;
}

function isZoteroMainWindow(win: unknown): win is Window {
  if (!win || typeof win !== "object") return false;
  try {
    return Zotero.getMainWindows().some((mw) => mw === win);
  } catch {
    return false;
  }
}
