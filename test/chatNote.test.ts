import { assert } from "chai";
import {
  parseChatNote,
  serializeChatNote,
  CHAT_NOTE_MARKER,
} from "../src/modules/chatNote";
import { isPersistableItemKey } from "../src/modules/session";
import type { ChatMessage } from "../src/modules/types";

describe("serializeChatNote / parseChatNote", function () {
  it("round-trips user and assistant messages", function () {
    const msgs: ChatMessage[] = [
      { role: "user", content: "What is attention?", ts: "2026-01-01T00:00:00.000Z" },
      {
        role: "assistant",
        content: "Attention maps query to key/value.",
        ts: "2026-01-01T00:00:01.000Z",
      },
    ];
    const html = serializeChatNote(msgs);
    assert.include(html, CHAT_NOTE_MARKER);
    assert.deepEqual(parseChatNote(html), msgs);
  });

  it("embeds item key for standalone attachment notes", function () {
    const html = serializeChatNote(
      [{ role: "user", content: "hi" }],
      "W8ETS76C",
    );
    assert.include(html, 'data-ym-item-key="W8ETS76C"');
  });

  it("round-trips thinking and HTML special characters", function () {
    const msgs: ChatMessage[] = [
      {
        role: "user",
        content: 'Compare <A> & "B"',
        ts: "2026-01-02T00:00:00.000Z",
      },
      {
        role: "assistant",
        content: "A > B\nsecond line",
        thinking: "Check paper §1 & figure <2>",
        ts: "2026-01-02T00:00:01.000Z",
      },
    ];
    const parsed = parseChatNote(serializeChatNote(msgs));
    assert.deepEqual(parsed, msgs);
  });

  it("returns empty array for unrelated HTML", function () {
    assert.deepEqual(parseChatNote("<p>hello</p>"), []);
    assert.deepEqual(parseChatNote(""), []);
  });
});

describe("isPersistableItemKey", function () {
  it("accepts real item keys and rejects title fallbacks", function () {
    assert.isTrue(isPersistableItemKey("ABCD1234"));
    assert.isFalse(isPersistableItemKey("title-12345"));
    assert.isFalse(isPersistableItemKey(""));
  });
});
