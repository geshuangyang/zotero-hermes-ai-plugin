import { assert } from "chai";
import { classifyBridgeError } from "../src/modules/hermesDoctor";

describe("classifyBridgeError", function () {
  it("maps missing hermes", function () {
    assert.equal(
      classifyBridgeError(new Error("未找到 Hermes CLI")).code,
      "hermes-not-found",
    );
  });

  it("maps timeout", function () {
    assert.equal(
      classifyBridgeError(new Error("杨梅长时间无响应（180 秒无进度更新）")).code,
      "hermes-timeout",
    );
  });

  it("maps bad reply", function () {
    assert.equal(
      classifyBridgeError(new Error("杨梅回复缺少有效 answer 字段")).code,
      "hermes-bad-reply",
    );
  });

  it("maps exit code", function () {
    assert.equal(
      classifyBridgeError(new Error("无法连接到杨梅 (exit 1)")).code,
      "hermes-exit",
    );
  });
});
