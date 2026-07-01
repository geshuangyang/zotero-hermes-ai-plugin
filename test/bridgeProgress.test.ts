import { assert } from "chai";
import { parseBridgeProgress } from "../src/modules/bridgeProtocol";

describe("parseBridgeProgress", function () {
  it("parses valid progress", function () {
    const p = parseBridgeProgress(
      JSON.stringify({
        status: "正在生成回答…",
        thinking: "关联了 Transformer 相关记忆",
        partial_answer: "第一部分回答",
        updated_at: "2026-01-01T00:00:00.000Z",
      }),
    );
    assert.equal(p.status, "正在生成回答…");
    assert.equal(p.thinking, "关联了 Transformer 相关记忆");
    assert.equal(p.partial_answer, "第一部分回答");
  });

  it("defaults status when missing", function () {
    const p = parseBridgeProgress(JSON.stringify({}));
    assert.equal(p.status, "processing");
  });
});
