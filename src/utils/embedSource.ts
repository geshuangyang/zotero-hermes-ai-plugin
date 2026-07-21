/** Read fenced embed payload from template (or legacy data-* attrs). */

export function readEmbedSource(node: HTMLElement): string {
  const tpl = node.querySelector("template.ym-embed-src");
  if (tpl?.textContent) return tpl.textContent;
  return (
    node.getAttribute("data-spec") ||
    node.getAttribute("data-source") ||
    ""
  );
}
