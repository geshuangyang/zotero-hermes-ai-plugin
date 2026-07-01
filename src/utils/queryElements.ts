/** Collect HTMLElement matches from querySelectorAll (Zotero typings-safe) */
export function queryElements<E extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string,
): E[] {
  const list = root.querySelectorAll(selector);
  const out: E[] = [];
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    if (el?.nodeType === 1) out.push(el as E);
  }
  return out;
}
