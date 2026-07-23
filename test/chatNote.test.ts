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
      {
        role: "user",
        content: "What is attention?",
        ts: "2026-01-01T00:00:00.000Z",
      },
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

  it("renders markdown as rich HTML while round-tripping raw source", function () {
    const content =
      "### Findings\n**bold** and `code`\n- item one\n- item two\n```js\nconst x = 1;\n```";
    const msgs: ChatMessage[] = [
      { role: "assistant", content, ts: "2026-01-03T00:00:00.000Z" },
    ];
    const html = serializeChatNote(msgs);
    assert.include(html, "<h3>Findings</h3>");
    assert.include(html, "<strong>bold</strong>");
    assert.include(html, "<li>item one</li>");
    assert.include(html, '<pre><code class="language-js">const x = 1;');
    assert.deepEqual(parseChatNote(html), msgs);
  });

  it("renders blockquote, hr, ordered list and table markdown", function () {
    const content =
      "> a quote\n\n---\n\n1. first\n2. second\n\n| a | b |\n| --- | --- |\n| 1 | 2 |";
    const msgs: ChatMessage[] = [
      { role: "assistant", content, ts: "2026-01-06T00:00:00.000Z" },
    ];
    const html = serializeChatNote(msgs);
    assert.include(html, "<blockquote>");
    assert.include(html, "<hr>");
    assert.include(html, "<ol>");
    assert.include(html, "<li>first</li>");
    assert.include(html, "<table>");
    assert.include(html, "<td>1</td>");
    assert.deepEqual(parseChatNote(html), msgs);
  });

  it("prefixes each message with hr and a role/time heading", function () {
    const msgs: ChatMessage[] = [
      { role: "user", content: "hi", ts: "2026-01-07T00:00:00.000Z" },
      { role: "assistant", content: "hello" },
    ];
    const html = serializeChatNote(msgs);
    const headings = html.match(
      /<hr\/><p><strong>[^<]+<\/strong>( · \d{4}-\d{2}-\d{2} \d{2}:\d{2})?<\/p>/g,
    );
    assert.lengthOf(headings ?? [], 2);
    // First message has a timestamp, second one omits the time part.
    assert.match(headings![0], / · \d{4}-\d{2}-\d{2} \d{2}:\d{2}<\/p>$/);
    assert.notMatch(headings![1], /·/);
    assert.deepEqual(parseChatNote(html), msgs);
  });

  it("emits thinking as a blockquote instead of details", function () {
    const msgs: ChatMessage[] = [
      {
        role: "assistant",
        content: "answer",
        thinking: "step 1\nstep 2",
        ts: "2026-01-08T00:00:00.000Z",
      },
    ];
    const html = serializeChatNote(msgs);
    assert.include(html, "<blockquote data-ym-thinking>");
    assert.notInclude(html, "<details");
    assert.notInclude(html, "<summary");
    assert.deepEqual(parseChatNote(html), msgs);
  });

  it("replaces svg fences with attachment images when a mapping is given", function () {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const content = "chart:\n```svg\n" + svg + "\n```";
    const msgs: ChatMessage[] = [
      { role: "assistant", content, ts: "2026-01-05T00:00:00.000Z" },
    ];
    const imgHtml =
      '<img class="ym-svg-img" data-attachment-key="ATTKEY01" data-ym-hash="abc" width="10" height="10" alt="SVG"/>';
    const html = serializeChatNote(msgs, undefined, new Map([[svg, imgHtml]]));
    assert.include(html, 'data-attachment-key="ATTKEY01"');
    assert.notInclude(html, "data:image/svg+xml");
    // Raw markdown still round-trips from data-ym-src.
    assert.deepEqual(parseChatNote(html), msgs);
  });

  it("parses legacy notes without data-ym-src via br conversion", function () {
    const legacy =
      '<div data-ym-chat="1" data-ym-chat-ver="1">' +
      '<section data-ym-role="user" data-ym-ts="2026-01-04T00:00:00.000Z">' +
      "<div data-ym-content>A &gt; B<br/>second line</div>" +
      "</section>" +
      '<section data-ym-role="assistant">' +
      "<div data-ym-content>hi</div>" +
      "<details data-ym-thinking><summary>思考过程</summary>" +
      "<div data-ym-thinking-body>step 1<br/>step 2</div></details>" +
      "</section>" +
      "</div>";
    assert.deepEqual(parseChatNote(legacy), [
      {
        role: "user",
        content: "A > B\nsecond line",
        ts: "2026-01-04T00:00:00.000Z",
      },
      { role: "assistant", content: "hi", thinking: "step 1\nstep 2" },
    ]);
  });
});

describe("isPersistableItemKey", function () {
  it("accepts real item keys and rejects title fallbacks", function () {
    assert.isTrue(isPersistableItemKey("ABCD1234"));
    assert.isFalse(isPersistableItemKey("title-12345"));
    assert.isFalse(isPersistableItemKey(""));
  });
});
