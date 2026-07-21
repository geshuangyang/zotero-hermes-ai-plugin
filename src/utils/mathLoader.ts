import { config } from "../../package.json";
import { loadChromeSubScript } from "./bundleLoader";
import { createHtmlElement } from "./dom";
import { queryElements } from "./queryElements";

interface YangmeiKatexApi {
  renderNodes: (nodes: HTMLElement[]) => void;
}

type ZoteroWithKatex = typeof Zotero & {
  YangmeiKatex?: YangmeiKatexApi;
};

function getKatexApi(): YangmeiKatexApi | null {
  return (Zotero as ZoteroWithKatex).YangmeiKatex ?? null;
}

let loadPromise: Promise<void> | null = null;

export function getKatexBundleUrl(): string {
  return `chrome://${config.addonRef}/content/scripts/${config.addonRef}-katex.js`;
}

export function loadKatexBundle(): Promise<void> {
  if (getKatexApi()) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const url = getKatexBundleUrl();
    try {
      loadChromeSubScript(url);
    } catch (e: any) {
      loadPromise = null;
      throw new Error(`加载 KaTeX 脚本失败: ${e?.message || e}`);
    }
    if (!getKatexApi()) {
      loadPromise = null;
      throw new Error("KaTeX bundle did not register");
    }
  })();

  return loadPromise;
}

export function createMathPlaceholder(
  doc: Document,
  source: string,
  display: boolean,
): HTMLElement {
  const el = createHtmlElement(doc, display ? "div" : "span");
  el.className = display
    ? "ym-math ym-math-block ym-math-pending"
    : "ym-math ym-math-inline ym-math-pending";
  el.setAttribute("data-source", source);
  el.setAttribute("data-display", display ? "true" : "false");
  const skel = createHtmlElement(doc, "span");
  skel.className = "ym-math-skeleton";
  skel.textContent = "…";
  el.appendChild(skel);
  return el;
}

export async function hydrateMathBlocks(root: HTMLElement): Promise<void> {
  const nodes = queryElements(
    root,
    ".ym-math[data-source]:not([data-hydrated])",
  );
  if (nodes.length === 0) return;

  try {
    await loadKatexBundle();
  } catch (e: any) {
    Zotero.debug(`[杨梅] KaTeX 加载失败: ${e?.message || e}`);
    const doc = root.ownerDocument!;
    for (const node of nodes) {
      const source = node.getAttribute("data-source") || "";
      node.replaceChildren();
      const label = createHtmlElement(doc, "span");
      label.className = "ym-math-error-label";
      label.textContent = "公式加载失败";
      node.appendChild(label);
      const code = createHtmlElement(doc, "code");
      code.className = "ym-ic";
      code.textContent = source;
      node.appendChild(code);
      node.setAttribute("data-hydrated", "1");
    }
    return;
  }

  const api = getKatexApi();
  if (!api) return;

  api.renderNodes(nodes);
  for (const node of nodes) {
    node.setAttribute("data-hydrated", "1");
  }
}
