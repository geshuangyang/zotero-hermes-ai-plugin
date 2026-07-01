// KaTeX 懒加载子 bundle — 注册 Zotero.YangmeiKatex

import katex from "katex";

function renderOneNode(node: HTMLElement): void {
  const source = node.getAttribute("data-source") || "";
  if (!source.trim()) return;

  const display = node.getAttribute("data-display") === "true";
  const doc = node.ownerDocument!;

  try {
    const html = katex.renderToString(source, {
      displayMode: display,
      throwOnError: false,
      output: "html",
    });
    node.classList.remove("ym-math-pending");
    node.replaceChildren();
    const inner = doc.createElement("span");
    inner.className = display ? "katex-display" : "katex";
    inner.innerHTML = html;
    node.appendChild(inner);
  } catch (e: any) {
    node.classList.add("ym-math-error");
    node.replaceChildren();
    const label = doc.createElement("span");
    label.className = "ym-math-error-label";
    label.textContent = "公式渲染失败";
    node.appendChild(label);
    const pre = doc.createElement("code");
    pre.className = "ym-ic";
    pre.textContent = source;
    node.appendChild(pre);
    Zotero.debug(`[杨梅] KaTeX 渲染失败: ${e?.message || e}`);
  }
}

function renderNodes(nodes: HTMLElement[]): void {
  for (const node of nodes) renderOneNode(node);
}

(Zotero as { YangmeiKatex?: { renderNodes: typeof renderNodes } }).YangmeiKatex =
  { renderNodes };
