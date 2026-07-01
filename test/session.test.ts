import { assert } from "chai";
import { paperSessionKey, trimHistory } from "../src/modules/session";

describe("paperSessionKey", function () {
  it("uses item key when available", function () {
    assert.equal(paperSessionKey("ABC123", "Some Title"), "ABC123");
  });

  it("falls back to title hash when key is empty", function () {
    const key1 = paperSessionKey("", "Paper A");
    const key2 = paperSessionKey("", "Paper B");
    assert.match(key1, /^title-\d+$/);
    assert.notEqual(key1, key2);
  });

  it("produces stable hash for same title", function () {
    assert.equal(
      paperSessionKey("", "Same Title"),
      paperSessionKey("", "Same Title"),
    );
  });
});

describe("trimHistory", function () {
  it("returns messages unchanged when under limit", function () {
    const msgs = [{ role: "user" as const, content: "hi" }];
    assert.deepEqual(trimHistory(msgs), msgs);
  });

  it("trims when over limit", function () {
    const msgs = Array.from({ length: 50 }, (_, i) => ({
      role: "user" as const,
      content: `msg-${i}`,
    }));
    const trimmed = trimHistory(msgs);
    assert.lengthOf(trimmed, 20);
    assert.equal(trimmed[0].content, "msg-30");
    assert.equal(trimmed[19].content, "msg-49");
  });
});
