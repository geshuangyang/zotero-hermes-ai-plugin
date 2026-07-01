import { assert } from "chai";
import { escapeHtml, md } from "../src/utils/html";

describe("escapeHtml", function () {
  it("escapes HTML special characters", function () {
    assert.equal(
      escapeHtml('<script>alert("x")</script>'),
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });
});

describe("md", function () {
  it("escapes raw HTML in content", function () {
    const result = md("<b>bold</b>");
    assert.include(result, "&lt;b&gt;");
    assert.notInclude(result, "<b>");
  });

  it("allows safe http links", function () {
    const result = md("[link](https://example.com)");
    assert.include(result, 'href="https://example.com"');
  });

  it("blocks javascript links", function () {
    const result = md("[evil](javascript:alert(1))");
    assert.notInclude(result, "javascript:");
    assert.include(result, "evil");
  });

  it("renders bold markdown", function () {
    const result = md("**bold**");
    assert.include(result, "<strong>bold</strong>");
  });
});
