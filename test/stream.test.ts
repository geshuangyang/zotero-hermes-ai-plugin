import { assert } from "chai";
import { splitStreamText } from "../src/utils/richContent";

describe("splitStreamText", function () {
  it("splits stable lines from tail", function () {
    const split = splitStreamText("## Title\n\nHello wor");
    assert.equal(split.stable, "## Title");
    assert.equal(split.tail, "Hello wor");
    assert.isNull(split.openFence);
  });

  it("handles single line as tail only", function () {
    const split = splitStreamText("partial");
    assert.equal(split.stable, "");
    assert.equal(split.tail, "partial");
  });

  it("detects open fenced block", function () {
    const split = splitStreamText("intro\n```mermaid\ngraph TD");
    assert.equal(split.stable, "intro");
    assert.equal(split.tail, "");
    assert.include(split.openFence, "```mermaid");
  });

  it("treats closed fence as normal text", function () {
    const split = splitStreamText("```\ncode\n```\nnext");
    assert.equal(split.stable, "```\ncode\n```");
    assert.equal(split.tail, "next");
  });
});
