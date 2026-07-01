import { assert } from "chai";
import { renderMarkdownToFragment } from "../src/utils/markdown";
import { splitStreamText } from "../src/utils/richContent";
import { hydrateChartBlocks } from "../src/utils/chartSvg";

function mockDocument(): Document {
  const createEl = (tag: string): HTMLElement => {
    const attrs: Record<string, string> = {};
    const el: any = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      className: "",
      classList: {
        _c: new Set<string>(),
        add(...cls: string[]) {
          cls.forEach((c) => this._c.add(c));
          el.className = [...this._c].join(" ");
        },
        contains(c: string) {
          return this._c.has(c);
        },
      },
      children: [] as any[],
      childNodes: [] as any[],
      attributes: attrs,
      appendChild(child: any) {
        this.children.push(child);
        this.childNodes.push(child);
        child.parentNode = el;
        return child;
      },
      append(...kids: any[]) {
        kids.forEach((k) => this.appendChild(k));
      },
      replaceChildren(...kids: any[]) {
        this.children = [];
        this.childNodes = [];
        kids.forEach((k) => this.appendChild(k));
      },
      replaceWith(next: any) {
        if (el.parentNode) {
          const idx = el.parentNode.children.indexOf(el);
          el.parentNode.children.splice(idx, 1, next);
        }
      },
      setAttribute(k: string, v: string) {
        attrs[k] = v;
        if (k === "class") el.className = v;
      },
      getAttribute(k: string) {
        return attrs[k] ?? null;
      },
      querySelectorAll(sel: string) {
        const all: any[] = [];
        const walk = (n: any) => {
          if (n.className && sel.includes(n.className.split(" ")[0])) {
            all.push(n);
          }
          for (const c of n.children || []) walk(c);
        };
        walk({ children: [el] });
        return all;
      },
      ownerDocument: null as any,
      parentNode: null as any,
      innerHTML: "",
    };
    Object.defineProperty(el, "textContent", {
      get() {
        if (el._text !== undefined) return el._text;
        return (el.children || [])
          .map((c: any) => c.textContent ?? c.text ?? "")
          .join("");
      },
      set(v: string) {
        el._text = v;
        el.children = [];
        el.childNodes = [];
      },
    });
    Object.defineProperty(el, "innerHTML", {
      get() {
        return el._html || "";
      },
      set(v: string) {
        el._html = v;
      },
    });
    el.ownerDocument = doc;
    return el;
  };

  const doc: any = {
    createDocumentFragment: () => {
      const frag = createEl("fragment") as any;
      frag.appendChild = (child: any) => {
        frag.children.push(child);
        frag.childNodes.push(child);
        return child;
      };
      return frag;
    },
    createElement: createEl,
    createElementNS: (_ns: string, tag: string) => createEl(tag),
    createTextNode: (text: string) => ({
      nodeType: 3,
      textContent: text,
      text,
    }),
  };

  return doc as Document;
}

function collectText(node: any): string {
  if (!node) return "";
  if (node.textContent !== undefined && node.children?.length === 0) {
    return node.textContent || node.text || "";
  }
  return (node.children || node.childNodes || [])
    .map((c: any) => collectText(c))
    .join("");
}

function findByClass(node: any, cls: string): any {
  if (node.className?.includes(cls)) return node;
  for (const c of node.children || []) {
    const f = findByClass(c, cls);
    if (f) return f;
  }
  return null;
}

describe("renderMarkdownToFragment", function () {
  it("renders headings and bold text", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "### Title\n\n**bold** text");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const h3 = findByClass(container, "ym-h3");
    assert.isOk(h3);
    assert.include(collectText(container), "bold");
  });

  it("renders unordered lists", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "- item one\n- item two");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const ul = findByClass(container, "ym-ul");
    assert.isOk(ul);
    assert.isAtLeast(ul.children.length, 2);
  });

  it("renders fenced code blocks", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "```python\ncode here\n```");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const pre = findByClass(container, "ym-code");
    assert.isOk(pre);
    assert.include(collectText(pre), "code here");
  });

  it("renders markdown tables", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(
      doc,
      "| A | B |\n|---|---|\n| 1 | 2 |",
    );
    const container = doc.createElement("div");
    container.appendChild(frag);
    const table = findByClass(container, "ym-table");
    assert.isOk(table);
  });

  it("renders horizontal rules", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "before\n\n---\n\nafter");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const hr = findByClass(container, "ym-hr");
    assert.isOk(hr);
  });

  it("renders chart placeholder in stream mode", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(
      doc,
      '```chart\n{"type":"bar","labels":["A"],"values":[1]}\n```',
      { mode: "stream" },
    );
    const container = doc.createElement("div");
    container.appendChild(frag);
    const pending = findByClass(container, "ym-chart-pending");
    assert.isOk(pending);
  });

  it("renders chart data-spec in final mode", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(
      doc,
      '```chart\n{"type":"bar","labels":["A"],"values":[1]}\n```',
      { mode: "final" },
    );
    const container = doc.createElement("div");
    container.appendChild(frag);
    hydrateChartBlocks(container);
    assert.include(collectText(container), "A");
  });

  it("renders inline math placeholder", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "Energy $E=mc^2$ formula");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const math = findByClass(container, "ym-math-inline");
    assert.isOk(math);
    assert.equal(math.getAttribute("data-source"), "E=mc^2");
  });
});

describe("splitStreamText stable chart", function () {
  it("keeps closed chart fence in stable region", function () {
    const split = splitStreamText(
      'text\n```chart\n{"type":"bar","labels":["X"],"values":[2]}\n```',
    );
    assert.include(split.stable, "```chart");
    assert.isNull(split.openFence);
  });
});
