import mermaid from "mermaid";

mermaid.initialize({
  startOnLoad: false,
  theme: "neutral",
  securityLevel: "loose",
  fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
});

async function renderOneNode(node: HTMLElement): Promise<void> {
  const source = node.getAttribute("data-source") || "";
  if (!source.trim()) return;

  const doc = node.ownerDocument!;
  node.replaceChildren();
  node.classList.remove("ym-mermaid-pending");

  const inner = doc.createElement("div");
  inner.className = "mermaid";
  inner.textContent = source;
  node.appendChild(inner);

  try {
    await mermaid.run({ nodes: [inner] });
  } catch (e: any) {
    Zotero.debug(`[杨梅] Mermaid 单图渲染失败: ${e?.message || e}`);
    node.replaceChildren();
    const label = doc.createElement("div");
    label.className = "ym-mermaid-label";
    label.textContent = "图表渲染失败";
    node.appendChild(label);
    const hint = doc.createElement("div");
    hint.className = "ym-mermaid-hint";
    hint.textContent = e?.message || "语法无效或不完整";
    node.appendChild(hint);
    const pre = doc.createElement("pre");
    pre.className = "ym-code ym-mermaid-src";
    pre.textContent = source;
    node.appendChild(pre);
  }
}

async function renderNodes(nodes: HTMLElement[]): Promise<void> {
  for (const node of nodes) {
    await renderOneNode(node);
  }
}

(Zotero as { YangmeiMermaid?: { renderNodes: typeof renderNodes } }).YangmeiMermaid =
  { renderNodes };
