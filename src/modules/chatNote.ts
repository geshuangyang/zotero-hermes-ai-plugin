/**
 * Persist Yangmei chat history as a single child note under a Zotero item.
 */

import type { ChatMessage } from "./types";
import { escapeHtml } from "../utils/html";
import { getString } from "../utils/locale";
import { isPersistableItemKey } from "./session";
import { resolveBibliographicItem } from "./reader";

export const CHAT_NOTE_TAG = "yangmei-chat";
export const CHAT_NOTE_MARKER = 'data-ym-chat="1"';
export const CHAT_NOTE_VER = "1";

function unescapeHtml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function contentToHtml(text: string): string {
  return escapeHtml(text).replace(/\r\n|\r|\n/g, "<br/>");
}

function htmlToContent(html: string): string {
  return unescapeHtml(html.replace(/<br\s*\/?>/gi, "\n"));
}

function noteLabel(
  id: "chat-note-title" | "chat-note-notice" | "sidebar-thinking-title",
  fallback: string,
): string {
  try {
    return getString(id);
  } catch {
    return fallback;
  }
}

/** Serialize messages to a managed Zotero note HTML document. */
export function serializeChatNote(
  msgs: ChatMessage[],
  itemKey?: string,
): string {
  const title = escapeHtml(
    noteLabel("chat-note-title", "杨梅助手 · 对话记录"),
  );
  const notice = escapeHtml(
    noteLabel(
      "chat-note-notice",
      "此笔记由杨梅助手自动维护，手动修改可能在下次对话后被覆盖。",
    ),
  );
  const thinkingTitle = escapeHtml(
    noteLabel("sidebar-thinking-title", "思考过程"),
  );

  const sections = msgs
    .map((msg) => {
      const role = msg.role === "assistant" ? "assistant" : "user";
      const ts = msg.ts ? ` data-ym-ts="${escapeHtml(msg.ts)}"` : "";
      const body = `<div data-ym-content>${contentToHtml(msg.content)}</div>`;
      const thinking =
        role === "assistant" && msg.thinking
          ? `<details data-ym-thinking><summary>${thinkingTitle}</summary>` +
            `<div data-ym-thinking-body>${contentToHtml(msg.thinking)}</div>` +
            `</details>`
          : "";
      return `<section data-ym-role="${role}"${ts}>${body}${thinking}</section>`;
    })
    .join("\n");

  const itemAttr = itemKey
    ? ` data-ym-item-key="${escapeHtml(itemKey)}"`
    : "";

  return (
    `<div ${CHAT_NOTE_MARKER} data-ym-chat-ver="${CHAT_NOTE_VER}"${itemAttr}>` +
    `<h1>${title}</h1>` +
    `<p><i>${notice}</i></p>` +
    sections +
    `</div>`
  );
}

/** Parse managed note HTML back into chat messages. Returns [] on failure. */
export function parseChatNote(html: string): ChatMessage[] {
  if (!html || !html.includes(CHAT_NOTE_MARKER)) return [];

  const sectionRe =
    /<section\s+([^>]*)>([\s\S]*?)<\/section>/gi;
  const msgs: ChatMessage[] = [];

  let match: RegExpExecArray | null;
  while ((match = sectionRe.exec(html)) !== null) {
    const attrs = match[1];
    const inner = match[2];
    const roleMatch = /data-ym-role="(user|assistant)"/i.exec(attrs);
    if (!roleMatch) continue;
    const role = roleMatch[1] as "user" | "assistant";
    const tsMatch = /data-ym-ts="([^"]*)"/i.exec(attrs);
    const contentMatch = /<div\s+data-ym-content>([\s\S]*?)<\/div>/i.exec(
      inner,
    );
    if (!contentMatch) continue;
    const thinkingMatch =
      /<div\s+data-ym-thinking-body>([\s\S]*?)<\/div>/i.exec(inner);

    const msg: ChatMessage = {
      role,
      content: htmlToContent(contentMatch[1]),
    };
    if (tsMatch?.[1]) msg.ts = unescapeHtml(tsMatch[1]);
    if (thinkingMatch?.[1]) msg.thinking = htmlToContent(thinkingMatch[1]);
    msgs.push(msg);
  }

  return msgs;
}

function resolveParentItem(
  itemKey: string,
  libraryID?: number,
): Zotero.Item | null {
  if (!isPersistableItemKey(itemKey)) return null;

  try {
    let found: Zotero.Item | null = null;
    if (libraryID != null && libraryID > 0) {
      const item = Zotero.Items.getByLibraryAndKey(libraryID, itemKey);
      if (item) found = item as Zotero.Item;
    }

    if (!found) {
      // Fallback: search user libraries when libraryID is unknown
      const libs = (Zotero.Libraries as any).getAll?.() ?? [];
      for (const lib of libs) {
        const id = lib.libraryID ?? lib.id;
        if (id == null) continue;
        const item = Zotero.Items.getByLibraryAndKey(id, itemKey);
        if (item) {
          found = item as Zotero.Item;
          break;
        }
      }
    }

    if (!found) return null;

    // Prefer parent bibliographic item; keep standalone attachments as host.
    return resolveBibliographicItem(found) as Zotero.Item;
  } catch (e: any) {
    Zotero.debug(`[杨梅] 解析文献条目失败: ${e?.message || e}`);
  }
  return null;
}

function noteMatchesHost(note: any, host: Zotero.Item): boolean {
  const body = note.getNote?.() ?? "";
  if (typeof body !== "string" || !body.includes(CHAT_NOTE_MARKER)) {
    return false;
  }
  if (body.includes(`data-ym-item-key="${host.key}"`)) return true;
  if (note.hasTag?.(CHAT_NOTE_TAG)) return true;
  return false;
}

function findRelatedChatNote(host: Zotero.Item): Zotero.Item | null {
  try {
    const relatedKeys: string[] =
      (host as any).relatedItems ??
      (host as any).getRelatedItemKeys?.() ??
      [];
    for (const key of relatedKeys) {
      const item = Zotero.Items.getByLibraryAndKey(
        (host as any).libraryID,
        key,
      ) as Zotero.Item | false;
      if (!item || !(item as any).isNote?.()) continue;
      if (noteMatchesHost(item, host)) return item as Zotero.Item;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function findChatNoteBySearch(host: Zotero.Item): Promise<Zotero.Item | null> {
  try {
    const s = new Zotero.Search();
    (s as any).libraryID = (host as any).libraryID;
    s.addCondition("itemType", "is", "note");
    s.addCondition("note", "contains", CHAT_NOTE_MARKER);
    s.addCondition("note", "contains", `data-ym-item-key="${host.key}"`);
    const ids: number[] = await s.search();
    if (!ids?.length) return null;
    const note = Zotero.Items.get(ids[0]) as Zotero.Item | false;
    return note && (note as any).isNote?.() ? (note as Zotero.Item) : null;
  } catch {
    return null;
  }
}

export function findChatNote(parent: Zotero.Item): Zotero.Item | null {
  try {
    const host = parent as any;
    // Child notes under regular bibliographic items
    if (host.isRegularItem?.()) {
      const noteIds: number[] = host.getNotes?.() ?? [];
      for (const id of noteIds) {
        const note = Zotero.Items.get(id) as Zotero.Item | false;
        if (!note || !(note as any).isNote?.()) continue;
        if (noteMatchesHost(note, parent)) return note as Zotero.Item;
      }
    }

    // Standalone attachments (or any host): related notes
    const related = findRelatedChatNote(parent);
    if (related) return related;
  } catch (e: any) {
    Zotero.debug(`[杨梅] 查找对话笔记失败: ${e?.message || e}`);
  }
  return null;
}

export async function ensureChatNote(parent: Zotero.Item): Promise<Zotero.Item> {
  const host = resolveBibliographicItem(parent) as Zotero.Item;
  const hostAny = host as any;

  let existing = findChatNote(host);
  if (!existing && hostAny.isAttachment?.()) {
    existing = await findChatNoteBySearch(host);
  }
  if (existing) return existing;

  const note = new Zotero.Item("note");
  note.libraryID = host.libraryID;
  const asChild = !!hostAny.isRegularItem?.();

  if (asChild) {
    note.parentID = host.id;
  }
  note.setNote(serializeChatNote([], host.key));
  await note.saveTx();

  if (!asChild) {
    // Standalone PDF: top-level note + bidirectional related link
    try {
      note.addRelatedItem(host);
      host.addRelatedItem(note);
      await note.saveTx();
      await host.saveTx();
    } catch (e: any) {
      Zotero.debug(`[杨梅] 关联独立附件笔记失败: ${e?.message || e}`);
    }
  }

  try {
    note.addTag(CHAT_NOTE_TAG);
    await note.saveTx();
  } catch {
    /* tag optional */
  }

  return note;
}

export async function loadChatFromNote(
  itemKey: string,
  libraryID?: number,
): Promise<ChatMessage[]> {
  const parent = resolveParentItem(itemKey, libraryID);
  if (!parent) return [];
  let note = findChatNote(parent);
  if (!note && (parent as any).isAttachment?.()) {
    note = await findChatNoteBySearch(parent);
  }
  if (!note) return [];
  try {
    const html = note.getNote?.() ?? "";
    return parseChatNote(html);
  } catch (e: any) {
    Zotero.debug(`[杨梅] 读取对话笔记失败: ${e?.message || e}`);
    return [];
  }
}

export async function saveChatToNote(
  itemKey: string,
  msgs: ChatMessage[],
  libraryID?: number,
): Promise<void> {
  const parent = resolveParentItem(itemKey, libraryID);
  if (!parent) return;
  const note = await ensureChatNote(parent);
  note.setNote(serializeChatNote(msgs, parent.key));
  if (!note.hasTag?.(CHAT_NOTE_TAG)) {
    try {
      note.addTag(CHAT_NOTE_TAG);
    } catch {
      /* ignore */
    }
  }
  await note.saveTx();
}
