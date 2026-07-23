import { assert } from "chai";
import { renderNoteMarkdown } from "../src/utils/noteMarkdown";

describe("renderNoteMarkdown", function () {
  it("escapes raw HTML in content", function () {
    const result = renderNoteMarkdown("<b>bold</b>");
    assert.include(result, "&lt;b&gt;");
    assert.notInclude(result, "<b>bold</b>");
  });

  it("allows safe http links", function () {
    const result = renderNoteMarkdown("[link](https://example.com)");
    assert.include(result, 'href="https://example.com"');
  });

  it("does not linkify javascript links", function () {
    const result = renderNoteMarkdown("[evil](javascript:alert(1))");
    assert.notInclude(result, "<a");
    assert.include(result, "evil");
  });

  it("renders bold and italic markdown", function () {
    const result = renderNoteMarkdown("**bold** and *italic*");
    assert.include(result, "<strong>bold</strong>");
    assert.include(result, "<em>italic</em>");
  });

  it("renders blockquotes", function () {
    const result = renderNoteMarkdown("> quoted line");
    assert.include(result, "<blockquote>");
    assert.include(result, "quoted line");
  });

  it("renders thematic breaks as hr", function () {
    const result = renderNoteMarkdown("above\n\n---\n\nbelow");
    assert.include(result, "<hr>");
  });

  it("renders ordered lists", function () {
    const result = renderNoteMarkdown("1. first\n2. second");
    assert.include(result, "<ol>");
    assert.include(result, "<li>first</li>");
    assert.include(result, "<li>second</li>");
  });

  it("renders tables", function () {
    const result = renderNoteMarkdown("| a | b |\n| --- | --- |\n| 1 | 2 |");
    assert.include(result, "<table>");
    assert.include(result, "<th>a</th>");
    assert.include(result, "<td>1</td>");
  });

  it("renders svg fences as data-URI images", function () {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const result = renderNoteMarkdown("```svg\n" + svg + "\n```");
    assert.include(result, '<img class="ym-svg-img"');
    assert.include(result, "data:image/svg+xml;charset=utf-8,");
    assert.notInclude(result, "<pre");
  });

  it("prefers svgImages mapping over data-URI", function () {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const imgHtml =
      '<img class="ym-svg-img" data-attachment-key="ATTKEY01" data-ym-hash="abc" width="10" height="10" alt="SVG"/>';
    const result = renderNoteMarkdown("```svg\n" + svg + "\n```", {
      svgImages: new Map([[svg, imgHtml]]),
    });
    assert.include(result, 'data-attachment-key="ATTKEY01"');
    assert.notInclude(result, "data:image/svg+xml");
  });

  it("keeps non-svg fences as escaped code blocks", function () {
    const result = renderNoteMarkdown("```python\nprint('<hi>')\n```");
    assert.include(result, "<pre>");
    assert.include(result, "&lt;hi&gt;");
    assert.notInclude(result, "<img");
  });

  it("treats svg fence without svg root as plain code", function () {
    const result = renderNoteMarkdown("```svg\nnot really svg\n```");
    assert.include(result, "<pre>");
    assert.notInclude(result, "<img");
  });
});
