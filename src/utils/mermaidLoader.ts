import { config } from "../../package.json";
import { loadChromeSubScript } from "./bundleLoader";
import { createHtmlElement } from "./dom";
import { readEmbedSource } from "./embedSource";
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
let loadContextKey = "";

export function getMermaidBundleUrl(): string {
  return `chrome://${config.addonRef}/content/scripts/${config.addonRef}-mermaid.js`;
}

export function loadMermaidBundle(doc?: Document): Promise<void> {
  if (getMermaidApi()) return Promise.resolve();

  const contextKey = doc?.defaultView
    ? `win:${doc.defaultView}`
    : "default";
  if (loadPromise && loadContextKey === contextKey) return loadPromise;

  loadContextKey = contextKey;
  loadPromise = (async () => {
    const url = getMermaidBundleUrl();
    try {
      loadChromeSubScript(url, doc?.defaultView ?? null);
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

function renderMermaidSource(
  doc: Document,
  source: string,
  note?: string,
): HTMLElement {
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-embed ym-mermaid ym-mermaid-src-wrap";
  wrap.setAttribute("data-hydrated", "1");

  if (note) {
    const hint = createHtmlElement(doc, "div");
    hint.className = "ym-mermaid-hint";
    hint.textContent = note;
    wrap.appendChild(hint);
  }

  const pre = createHtmlElement(doc, "pre");
  pre.className = "ym-code ym-mermaid-src";
  pre.textContent = source;
  wrap.appendChild(pre);
  return wrap;
}

export async function hydrateMermaidBlocks(root: HTMLElement): Promise<void> {
  const doc = root.ownerDocument!;
  const nodes = queryElements(
    root,
    ".ym-embed.ym-mermaid:not([data-hydrated]), .ym-mermaid[data-source]:not([data-hydrated])",
  );
  if (nodes.length === 0) return;

  try {
    await loadMermaidBundle(doc);
  } catch (e: any) {
    Zotero.debug(`[杨梅] Mermaid 加载失败: ${e?.message || e}`);
    for (const node of nodes) {
      const source = readEmbedSource(node);
      node.replaceWith(
        renderMermaidSource(doc, source, "Mermaid 渲染不可用，显示源码"),
      );
    }
    return;
  }

  const api = getMermaidApi();
  if (!api) return;

  for (const node of nodes) {
    const source = readEmbedSource(node);
    if (!source.trim()) {
      node.setAttribute("data-hydrated", "1");
      continue;
    }

    node.setAttribute("data-source", source);

    try {
      await api.renderNodes([node]);
    } catch (e: any) {
      Zotero.debug(`[杨梅] Mermaid 渲染失败: ${e?.message || e}`);
      node.replaceWith(
        renderMermaidSource(
          doc,
          source,
          e?.message || "Mermaid 语法无效或不完整",
        ),
      );
    }
  }
}
