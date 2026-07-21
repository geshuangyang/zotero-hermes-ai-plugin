/** Minimal DOM mock for unit tests (supports markdown-it-v toNative + ym hydrate). */

export function mockDocument(): Document {
  const createEl = (tag: string): HTMLElement => {
    const attrs: Record<string, string> = {};
    const el: any = {
      tagName: tag.toUpperCase(),
      localName: tag.toLowerCase(),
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
      parentNode: null as any,
      appendChild(child: any) {
        if (child.parentNode) {
          child.parentNode.removeChild(child);
        }
        this.children.push(child);
        this.childNodes.push(child);
        child.parentNode = el;
        return child;
      },
      append(...kids: any[]) {
        kids.forEach((k) => this.appendChild(k));
      },
      removeChild(child: any) {
        const idx = this.children.indexOf(child);
        if (idx >= 0) {
          this.children.splice(idx, 1);
          this.childNodes.splice(idx, 1);
          child.parentNode = null;
        }
        return child;
      },
      replaceChildren(...kids: any[]) {
        [...this.children].forEach((c) => this.removeChild(c));
        kids.forEach((k) => this.appendChild(k));
      },
      replaceWith(next: any) {
        const parent = el.parentNode;
        if (!parent) return;
        const idx = parent.children.indexOf(el);
        parent.removeChild(el);
        parent.children.splice(idx, 0, next);
        parent.childNodes.splice(idx, 0, next);
        next.parentNode = parent;
      },
      setAttribute(k: string, v: string) {
        attrs[k] = v;
        if (k === "class") {
          el.className = v;
          el.classList._c = new Set(v.split(/\s+/).filter(Boolean));
        }
      },
      getAttribute(k: string) {
        return attrs[k] ?? null;
      },
      getAttributeNames() {
        return Object.keys(attrs);
      },
      removeAttribute(k: string) {
        delete attrs[k];
      },
      closest(sel: string) {
        let n: any = el;
        while (n) {
          if (matchesSelector(n, sel)) return n;
          n = n.parentNode;
        }
        return null;
      },
      querySelectorAll(sel: string) {
        const all: any[] = [];
        const walk = (n: any) => {
          if (matchesSelector(n, sel)) all.push(n);
          for (const c of n.children || []) walk(c);
        };
        walk(el);
        return all;
      },
      querySelector(sel: string) {
        return this.querySelectorAll(sel)[0] ?? null;
      },
      ownerDocument: null as any,
      innerHTML: "",
    };

    Object.defineProperty(el, "firstChild", {
      get() {
        return el.childNodes[0] ?? null;
      },
    });
    Object.defineProperty(el, "lastChild", {
      get() {
        return el.childNodes[el.childNodes.length - 1] ?? null;
      },
    });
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

  function matchesSelector(n: any, sel: string): boolean {
    if (!n || n.nodeType !== 1) return false;
    const tagOnly = sel.match(/^([a-z][a-z0-9-]*)$/i);
    if (tagOnly) {
      return (
        n.tagName === tagOnly[1].toUpperCase() ||
        n.localName === tagOnly[1].toLowerCase()
      );
    }
    const requiredClasses =
      sel.match(/\.([a-z0-9_-]+)/gi)?.map((c) => c.slice(1)) ?? [];
    const excludeHydrated = sel.includes(":not([data-hydrated])");
    const cn = n.className || "";
    const classOk =
      requiredClasses.length === 0 ||
      requiredClasses.every((rc) => cn.includes(rc));
    return classOk && (!excludeHydrated || !n.getAttribute?.("data-hydrated"));
  }

  const doc: any = {
    createDocumentFragment: () => {
      const frag = createEl("fragment") as any;
      frag.appendChild = (child: any) => {
        if (child.parentNode) {
          child.parentNode.removeChild(child);
        }
        frag.children.push(child);
        frag.childNodes.push(child);
        child.parentNode = frag;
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
      parentNode: null,
    }),
    importNode(node: any, deep: boolean) {
      const copy = createEl(
        node.localName || node.tagName?.toLowerCase() || "svg",
      );
      copy.localName = node.localName || copy.localName;
      if (node.attributes) {
        for (const [k, v] of Object.entries(node.attributes)) {
          copy.setAttribute(k, String(v));
        }
      }
      if (deep) {
        for (const child of node.children || []) {
          copy.appendChild(doc.importNode(child, true));
        }
      }
      return copy;
    },
    defaultView: {
      DOMParser: class {
        parseFromString(str: string) {
          const ok = /<svg[\s>]/i.test(str);
          const root = createEl("svg");
          root.localName = "svg";
          return {
            documentElement: root,
            getElementsByTagName(name: string) {
              if (name === "parsererror" && !ok) return [{ length: 1 }];
              return { length: 0 };
            },
          };
        }
      },
    },
  };

  return doc as Document;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

export function collectText(node: any): string {
  if (!node) return "";
  if (node.nodeType === 3) {
    return node.textContent ?? node.text ?? "";
  }
  const kids = node.children || node.childNodes || [];
  if (kids.length > 0) {
    return kids.map((c: any) => collectText(c)).join("");
  }
  const raw = node.textContent ?? node.text;
  if (raw) return raw;
  return stripHtml(node.innerHTML ?? node._html ?? "");
}

export function findByClass(node: any, cls: string): any {
  if (node.className?.includes(cls)) return node;
  for (const c of node.children || []) {
    const f = findByClass(c, cls);
    if (f) return f;
  }
  return null;
}
