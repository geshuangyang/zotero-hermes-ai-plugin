import { createHtmlElement } from "./dom";
import { readEmbedSource } from "./embedSource";
import { queryElements } from "./queryElements";

const UNSAFE_ATTR_RE = /^on/i;
const UNSAFE_HREF_RE = /^\s*javascript:/i;

export function parseSvgSource(raw: string, doc: Document): SVGSVGElement | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parser = new doc.defaultView!.DOMParser();
  const parsed = parser.parseFromString(trimmed, "image/svg+xml");
  const root = parsed.documentElement;
  if (!root || root.localName !== "svg") return null;

  if (parsed.getElementsByTagName("parsererror").length > 0) return null;

  return doc.importNode(root, true) as SVGSVGElement;
}

export function sanitizeSvg(svg: SVGSVGElement): void {
  const walk = (el: Element) => {
    if (el.localName === "script" || el.localName === "foreignObject") {
      el.remove();
      return;
    }

    const names = el.getAttributeNames
      ? el.getAttributeNames()
      : [...el.attributes].map((a) => a.name);

    for (const name of names) {
      const value = el.getAttribute(name) ?? "";
      if (
        UNSAFE_ATTR_RE.test(name) ||
        (name === "href" && UNSAFE_HREF_RE.test(value)) ||
        (name === "xlink:href" && UNSAFE_HREF_RE.test(value))
      ) {
        el.removeAttribute(name);
      }
    }

    for (const child of [...el.children]) {
      walk(child);
    }
  };

  walk(svg);
}

function renderSvgError(
  doc: Document,
  source: string,
  message: string,
): HTMLElement {
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-embed ym-svg ym-svg-error";
  wrap.setAttribute("data-hydrated", "1");

  const label = createHtmlElement(doc, "div");
  label.className = "ym-embed-pending";
  label.textContent = message;
  wrap.appendChild(label);

  const pre = createHtmlElement(doc, "pre");
  pre.className = "ym-code ym-svg-src";
  pre.textContent = source;
  wrap.appendChild(pre);
  return wrap;
}

export function hydrateSvgBlocks(root: HTMLElement): void {
  const doc = root.ownerDocument!;
  const nodes = queryElements(
    root,
    ".ym-embed.ym-svg:not([data-hydrated])",
  );

  for (const node of nodes) {
    const raw = readEmbedSource(node);
    const svg = parseSvgSource(raw, doc);

    if (!svg) {
      node.replaceWith(renderSvgError(doc, raw, "SVG 解析失败"));
      continue;
    }

    sanitizeSvg(svg);

    const wrap = createHtmlElement(doc, "div");
    wrap.className = "ym-embed ym-svg";
    wrap.setAttribute("data-hydrated", "1");
    if (!svg.getAttribute("xmlns")) {
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }
    wrap.appendChild(svg);
    node.replaceWith(wrap);
  }
}
