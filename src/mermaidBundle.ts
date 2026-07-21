import mermaid from "mermaid";

mermaid.initialize({
  startOnLoad: false,
  theme: "neutral",
  securityLevel: "loose",
  fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
});

let renderSeq = 0;

function renderMermaidError(
  node: HTMLElement,
  source: string,
  message: string,
  hint?: string,
): void {
  const doc = node.ownerDocument!;
  node.replaceChildren();
  const label = doc.createElement("div");
  label.className = "ym-mermaid-label";
  label.textContent = message;
  node.appendChild(label);
  if (hint) {
    const hintEl = doc.createElement("div");
    hintEl.className = "ym-mermaid-hint";
    hintEl.textContent = hint;
    node.appendChild(hintEl);
  }
  const pre = doc.createElement("pre");
  pre.className = "ym-code ym-mermaid-src";
  pre.textContent = source;
  node.appendChild(pre);
  node.setAttribute("data-hydrated", "1");
}

async function renderOneNode(node: HTMLElement): Promise<void> {
  const tpl = node.querySelector("template.ym-embed-src");
  const source =
    tpl?.textContent?.trim() ||
    node.getAttribute("data-source") ||
    "";
  if (!source.trim()) return;

  node.replaceChildren();
  node.classList.remove("ym-mermaid-pending");

  try {
    const id = `ym-mmd-${++renderSeq}`;
    const { svg, bindFunctions } = await mermaid.render(id, source);
    node.innerHTML = svg;
    bindFunctions?.(node);
    node.setAttribute("data-hydrated", "1");
  } catch (e: any) {
    Zotero.debug(`[杨梅] Mermaid 单图渲染失败: ${e?.message || e}`);
    renderMermaidError(
      node,
      source,
      "图表渲染失败",
      e?.message || "语法无效或不完整",
    );
  }
}

async function renderNodes(nodes: HTMLElement[]): Promise<void> {
  for (const node of nodes) {
    await renderOneNode(node);
  }
}

(Zotero as { YangmeiMermaid?: { renderNodes: typeof renderNodes } }).YangmeiMermaid =
  { renderNodes };
