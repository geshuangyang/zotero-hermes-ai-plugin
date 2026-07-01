import { assert } from "chai";
import { renderMarkdownToFragment } from "../src/utils/markdown";

function mockDocument(): Document {
  const createEl = (tag: string): any => {
    const attrs: Record<string, string> = {};
    const el: any = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      className: "",
      children: [],
      setAttribute(k: string, v: string) {
        attrs[k] = v;
      },
      getAttribute(k: string) {
        return attrs[k] ?? null;
      },
      appendChild(child: any) {
        this.children.push(child);
        return child;
      },
      replaceChildren() {
        this.children = [];
      },
      ownerDocument: null,
      innerHTML: "",
    };
    Object.defineProperty(el, "textContent", {
      get() {
        return (el.children || [])
          .map((c: any) => c.textContent ?? c.text ?? "")
          .join("");
      },
      set(v: string) {
        el._text = v;
      },
    });
    return el;
  };
  const doc: any = {
    createDocumentFragment: () => {
      const frag = createEl("fragment");
      frag.childNodes = [];
      const orig = frag.appendChild.bind(frag);
      frag.appendChild = (c: any) => {
        frag.childNodes.push(c);
        return orig(c);
      };
      return frag;
    },
    createElement: createEl,
    createElementNS: (_ns: string, tag: string) => createEl(tag),
    createTextNode: (text: string) => ({ textContent: text, text }),
  };
  for (const k of Object.keys(doc)) {
    if (typeof doc[k] === "function") {
      const fn = doc[k];
      doc[k] = (...args: any[]) => {
        const r = fn(...args);
        if (r && r.ownerDocument === null) r.ownerDocument = doc;
        return r;
      };
    }
  }
  return doc;
}

describe("math placeholders", function () {
  it("parses block math $$...$$", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "$$\\frac{a}{b}$$");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const walk = (n: any): any => {
      if (n.className?.includes("ym-math-block")) return n;
      for (const c of n.children || []) {
        const f = walk(c);
        if (f) return f;
      }
      return null;
    };
    const block = walk(container);
    assert.isOk(block);
    assert.equal(block.getAttribute("data-source"), "\\frac{a}{b}");
  });

  it("leaves unclosed dollar as text in inline render", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "value $x");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const text = container.textContent || "";
    assert.include(text, "$x");
  });
});
