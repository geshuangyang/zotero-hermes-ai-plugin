import { assert } from "chai";
import { sanitizeSvg } from "../src/utils/svgEmbed";

function mockSvgElement(
  tag: string,
  attrs: Record<string, string> = {},
  children: any[] = [],
): any {
  const attributes = { ...attrs };
  const el: any = {
    localName: tag,
    tagName: tag.toUpperCase(),
    attributes,
    children,
    remove() {
      const parent = el.parent;
      if (parent) {
        parent.children = parent.children.filter((c: any) => c !== el);
      }
    },
    removeAttribute(name: string) {
      delete attributes[name];
    },
    getAttribute(name: string) {
      return attributes[name] ?? null;
    },
    getAttributeNames() {
      return Object.keys(attributes);
    },
    parent: null as any,
  };
  for (const child of children) {
    child.parent = el;
  }
  return el;
}

describe("sanitizeSvg", function () {
  it("removes script and foreignObject nodes", function () {
    const script = mockSvgElement("script");
    const foreign = mockSvgElement("foreignObject");
    const rect = mockSvgElement("rect", { width: "10", height: "10" });
    const svg = mockSvgElement("svg", {}, [script, foreign, rect]);

    sanitizeSvg(svg);

    assert.equal(svg.children.length, 1);
    assert.equal(svg.children[0].localName, "rect");
  });

  it("strips on* attributes and javascript: href", function () {
    const rect = mockSvgElement("rect", {
      width: "10",
      height: "10",
      onclick: "alert(1)",
      href: "javascript:alert(1)",
    });
    const svg = mockSvgElement("svg", {}, [rect]);

    sanitizeSvg(svg);

    assert.isUndefined(rect.attributes.onclick);
    assert.isUndefined(rect.attributes.href);
    assert.equal(rect.attributes.width, "10");
  });
});
