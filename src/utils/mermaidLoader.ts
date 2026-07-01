import { config } from "../../package.json";
import { createHtmlElement } from "./dom";
import { queryElements } from "./queryElements";

interface YangmeiMermaidApi {
  renderNodes: (nodes: HTMLElement[]) => Promise<void>;
}

type ZoteroWithMermaid = typeof Zotero & {
  YangmeiMermaid?: YangmeiMermaidApi;
};

function getMermaidApi(): YangmeiMermaidApi | null {
  return (Zotero as ZoteroWithMermaid).YangmeiMermaid ?? null;
}

let loadPromise: Promise<void> | null = null;

export function getMermaidBundleUrl(): string {
  return `chrome://${config.addonRef}/content/scripts/${config.addonRef}-mermaid.js`;
}

export function loadMermaidBundle(): Promise<void> {
  if (getMermaidApi()) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const url = getMermaidBundleUrl();
    try {
      Services.scriptloader.loadSubScript(url, { Zotero, Services });
    } catch (e: any) {
      loadPromise = null;
      throw new Error(`加载 Mermaid 脚本失败: ${e?.message || e}`);
    }
    if (!getMermaidApi()) {
      loadPromise = null;
      throw new Error("Mermaid bundle did not register");
    }
  })();

  return loadPromise;
}

function renderMermaidPlaceholder(
  doc: Document,
  source: string,
  message: string,
  hint?: string,
): HTMLElement {
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-mermaid ym-mermaid-pending";
  const label = createHtmlElement(doc, "div");
  label.className = "ym-mermaid-label";
  label.textContent = message;
  wrap.appendChild(label);
  if (hint) {
    const hintEl = createHtmlElement(doc, "div");
    hintEl.className = "ym-mermaid-hint";
    hintEl.textContent = hint;
    wrap.appendChild(hintEl);
  }
  const pre = createHtmlElement(doc, "pre");
  pre.className = "ym-code ym-mermaid-src";
  pre.textContent = source;
  wrap.appendChild(pre);
  return wrap;
}

export function createMermaidPlaceholder(
  doc: Document,
  source: string,
): HTMLElement {
  const el = createHtmlElement(doc, "div");
  el.className = "ym-mermaid";
  el.setAttribute("data-source", source);
  const skel = createHtmlElement(doc, "div");
  skel.className = "ym-mermaid-skeleton";
  skel.textContent = "…";
  el.appendChild(skel);
  return el;
}

export async function hydrateMermaidBlocks(root: HTMLElement): Promise<void> {
  const doc = root.ownerDocument!;
  const nodes = queryElements(root, ".ym-mermaid[data-source]");
  if (nodes.length === 0) return;

  try {
    await loadMermaidBundle();
  } catch (e: any) {
    Zotero.debug(`[杨梅] Mermaid 加载失败: ${e?.message || e}`);
    for (const node of nodes) {
      const source = node.getAttribute("data-source") || "";
      node.replaceWith(
        renderMermaidPlaceholder(doc, source, "图表加载失败", e?.message),
      );
    }
    return;
  }

  const api = getMermaidApi();
  if (!api) return;

  for (const node of nodes) {
    try {
      await api.renderNodes([node]);
    } catch (e: any) {
      Zotero.debug(`[杨梅] Mermaid 渲染失败: ${e?.message || e}`);
      const source = node.getAttribute("data-source") || "";
      node.replaceWith(
        renderMermaidPlaceholder(doc, source, "图表渲染失败", e?.message),
      );
    }
  }
}
