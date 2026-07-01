/** Re-export markdown-it engine (replaces legacy line-scanner parser) */
import {
  renderMarkdownToFragment as renderMd,
} from "./markdownEngine";

export {
  appendInlineMarkdown,
  renderMarkdownToFragment,
  renderInlineFragment,
  escapeHtml,
  type RenderMarkdownOptions,
} from "./markdownEngine";

export function setPlainOrMarkdown(
  doc: Document,
  el: HTMLElement,
  content: string,
  markdown: boolean,
): void {
  el.replaceChildren();
  if (markdown) {
    el.appendChild(renderMd(doc, content));
  } else {
    el.textContent = content;
  }
}
