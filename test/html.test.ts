import { assert } from "chai";
import { escapeHtml, isSafeUrl } from "../src/utils/html";

describe("escapeHtml", function () {
  it("escapes HTML special characters", function () {
    assert.equal(
      escapeHtml('<script>alert("x")</script>'),
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });
});

describe("isSafeUrl", function () {
  it("accepts http(s) urls and rejects javascript urls", function () {
    assert.isTrue(isSafeUrl("https://example.com"));
    assert.isTrue(isSafeUrl("http://example.com/a?b=1"));
    assert.isFalse(isSafeUrl("javascript:alert(1)"));
    assert.isFalse(isSafeUrl("data:text/html,<b>x</b>"));
  });
});
