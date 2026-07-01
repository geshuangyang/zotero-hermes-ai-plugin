import { assert } from "chai";
import { parseBridgeReply } from "../src/modules/bridgeProtocol";

describe("parseBridgeReply", function () {
  it("parses a valid reply", function () {
    const reply = parseBridgeReply(
      JSON.stringify({
        id: "1",
        query_id: "q1",
        timestamp: "2026-01-01T00:00:00.000Z",
        answer: "Hello",
        knowledge_saved: ["concept"],
        related_memories: ["memory1"],
      }),
    );
    assert.equal(reply.answer, "Hello");
    assert.deepEqual(reply.knowledge_saved, ["concept"]);
    assert.deepEqual(reply.related_memories, ["memory1"]);
  });

  it("defaults optional arrays when missing", function () {
    const reply = parseBridgeReply(JSON.stringify({ answer: "OK" }));
    assert.equal(reply.answer, "OK");
    assert.deepEqual(reply.knowledge_saved, []);
    assert.deepEqual(reply.related_memories, []);
  });

  it("rejects invalid JSON", function () {
    assert.throws(() => parseBridgeReply("{not json"), /无效的 JSON/);
  });

  it("rejects missing answer", function () {
    assert.throws(
      () => parseBridgeReply(JSON.stringify({ knowledge_saved: [] })),
      /缺少有效 answer/,
    );
  });

  it("rejects empty answer", function () {
    assert.throws(
      () => parseBridgeReply(JSON.stringify({ answer: "   " })),
      /缺少有效 answer/,
    );
  });
});
