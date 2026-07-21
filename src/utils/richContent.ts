import {
  appendInlineMarkdown,
  renderMarkdownToFragment,
  type RenderMarkdownOptions,
} from "./markdown";
import { hydrateMermaidBlocks } from "./mermaidLoader";
import { hydrateMathBlocks } from "./mathLoader";
import { hydrateChartBlocks } from "./chartSvg";
import { hydrateSvgBlocks } from "./svgEmbed";
import { createHtmlElement } from "./dom";

export interface RenderRichContentOptions extends RenderMarkdownOptions {
  mode: "stream" | "final";
}

export function renderRichContent(
  doc: Document,
  container: HTMLElement,
  text: string,
  options: RenderRichContentOptions,
): void {
  container.replaceChildren();
  container.appendChild(
    renderMarkdownToFragment(doc, text, { mode: options.mode }),
  );
  if (options.mode === "final") {
    hydrateChartBlocks(container);
    hydrateSvgBlocks(container);
  }
}

export async function hydrateRichBlocks(container: HTMLElement): Promise<void> {
  hydrateChartBlocks(container);
  hydrateSvgBlocks(container);
  await hydrateMermaidBlocks(container);
  await hydrateMathBlocks(container);
}

export async function renderRichContentFinal(
  doc: Document,
  container: HTMLElement,
  text: string,
): Promise<void> {
  renderRichContent(doc, container, text, { mode: "final" });
  await hydrateRichBlocks(container);
}

export interface StreamTextSplit {
  stable: string;
  tail: string;
  openFence: string | null;
}

/** Split streaming text into stable markdown and incomplete tail */
export function splitStreamText(text: string): StreamTextSplit {
  const normalized = text.replace(/\r\n/g, "\n");
  if (!normalized) {
    return { stable: "", tail: "", openFence: null };
  }

  const lines = normalized.split("\n");
  let fenceCount = 0;
  let openFenceIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("```")) {
      fenceCount++;
      if (fenceCount % 2 === 1) openFenceIndex = i;
    }
  }

  if (fenceCount % 2 === 1 && openFenceIndex >= 0) {
    const stable = lines.slice(0, openFenceIndex).join("\n");
    const openFence = lines.slice(openFenceIndex).join("\n");
    return { stable, tail: "", openFence };
  }

  const lastNl = normalized.lastIndexOf("\n");
  if (lastNl < 0) {
    return { stable: "", tail: normalized, openFence: null };
  }

  return {
    stable: normalized.slice(0, lastNl).replace(/\n+$/, ""),
    tail: normalized.slice(lastNl + 1),
    openFence: null,
  };
}

function openFenceLabel(openFence: string): string {
  const first = openFence.split("\n")[0] || "";
  const lang = first.slice(3).trim().toLowerCase();
  if (lang === "mermaid") return "流程图生成中…";
  if (lang === "chart") return "图表生成中…";
  if (lang === "svg") return "图形生成中…";
  return "代码生成中…";
}

function appendStreamingCursor(doc: Document, parent: HTMLElement): void {
  const cursor = createHtmlElement(doc, "span");
  cursor.className = "ym-cursor";
  parent.appendChild(cursor);
}

export function renderStreamingContent(
  doc: Document,
  container: HTMLElement,
  visibleText: string,
): void {
  container.replaceChildren();
  const split = splitStreamText(visibleText);

  if (split.stable) {
    container.appendChild(
      renderMarkdownToFragment(doc, split.stable, { mode: "final" }),
    );
    hydrateChartBlocks(container);
    hydrateSvgBlocks(container);
    void hydrateMathBlocks(container);
  }

  if (split.openFence) {
    const pending = createHtmlElement(doc, "div");
    pending.className = "ym-code-pending";
    const label = createHtmlElement(doc, "div");
    label.className = "ym-code-pending-label";
    label.textContent = openFenceLabel(split.openFence);
    pending.appendChild(label);
    const pre = createHtmlElement(doc, "pre");
    pre.className = "ym-code";
    const fenceLines = split.openFence.split("\n");
    pre.textContent = fenceLines.slice(1).join("\n");
    pending.appendChild(pre);
    appendStreamingCursor(doc, pending);
    container.appendChild(pending);
    return;
  }

  if (split.tail) {
    const tailEl = createHtmlElement(doc, "p");
    tailEl.className = "ym-stream-tail";
    appendInlineMarkdown(doc, tailEl, split.tail);
    appendStreamingCursor(doc, tailEl);
    container.appendChild(tailEl);
    return;
  }

  if (visibleText.length > 0) {
    const tailEl = createHtmlElement(doc, "p");
    tailEl.className = "ym-stream-tail";
    appendStreamingCursor(doc, tailEl);
    container.appendChild(tailEl);
  }
}
