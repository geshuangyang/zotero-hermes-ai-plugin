import { assert } from "chai";
import { renderMarkdownToFragment } from "../src/utils/markdown";
import { splitStreamText } from "../src/utils/richContent";
import { hydrateChartBlocks } from "../src/utils/chartSvg";
import { hydrateSvgBlocks } from "../src/utils/svgEmbed";
import { readEmbedSource } from "../src/utils/embedSource";
import {
  collectText,
  findByClass,
  mockDocument,
} from "./mockDocument";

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
    const pending = findByClass(container, "ym-embed-pending");
    assert.isOk(pending);
  });

  it("stores chart JSON in template.ym-embed-src", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(
      doc,
      '```chart\n{"type":"bar","labels":["A","B"],"values":[1,2]}\n```',
      { mode: "final" },
    );
    const container = doc.createElement("div");
    container.appendChild(frag);
    const embed = findByClass(container, "ym-chart");
    assert.isOk(embed);
    const raw = readEmbedSource(embed);
    assert.include(raw, '"labels"');
    assert.include(raw, '"A"');
  });

  it("renders chart from template in final mode", function () {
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

  it("renders svg from template in final mode", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(
      doc,
      '```svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>\n```',
      { mode: "final" },
    );
    const container = doc.createElement("div");
    container.appendChild(frag);
    hydrateSvgBlocks(container);
    const svgWrap = findByClass(container, "ym-svg");
    assert.isOk(svgWrap);
    const svg =
      findByClass(svgWrap, "svg") ||
      svgWrap.children.find((c: any) => c.localName === "svg");
    assert.isOk(svg);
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
