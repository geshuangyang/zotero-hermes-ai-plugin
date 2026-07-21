import { assert } from "chai";
import { renderMarkdownToFragment } from "../src/utils/markdown";
import { collectText, findByClass, mockDocument } from "./mockDocument";

describe("math placeholders", function () {
  it("parses block math $$...$$", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "$$\\frac{a}{b}$$");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const block = findByClass(container, "ym-math-block");
    assert.isOk(block);
    assert.equal(block.getAttribute("data-source"), "\\frac{a}{b}");
  });

  it("leaves unclosed dollar as text in inline render", function () {
    const doc = mockDocument();
    const frag = renderMarkdownToFragment(doc, "value $x");
    const container = doc.createElement("div");
    container.appendChild(frag);
    const text = collectText(container);
    assert.include(text, "$x");
  });
});
