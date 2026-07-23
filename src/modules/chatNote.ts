/**
 * Persist Yangmei chat history as a single child note under a Zotero item.
 */

import type { ChatMessage } from "./types";
import { escapeHtml } from "../utils/html";
import {
  renderNoteMarkdown,
  type NoteMarkdownOptions,
} from "../utils/noteMarkdown";
import { getString } from "../utils/locale";
import { rasterizeSvgToPng } from "../utils/svgRaster";
import { isPersistableItemKey } from "./session";
import { resolveBibliographicItem } from "./reader";

export const CHAT_NOTE_TAG = "yangmei-chat";
export const CHAT_NOTE_MARKER = 'data-ym-chat="1"';
export const CHAT_NOTE_VER = "1";

function unescapeHtml(text: string): string {
  return text
    .replace(/&#x?0*(?:10|a);/gi, "\n")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Escape for use inside a double-quoted attribute; newlines survive HTML re-serialization. */
function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/\r\n|\r|\n/g, "&#10;");
}

/**
 * Rich display body plus raw markdown stashed in data-ym-src, so the note
 * renders nicely while round-trip loading restores the exact source text.
 */
function contentBlock(
  attr: "data-ym-content" | "data-ym-thinking-body",
  raw: string,
  mdOptions?: NoteMarkdownOptions,
): string {
  return `<div ${attr} data-ym-src="${escapeAttr(raw)}">${renderNoteMarkdown(raw, mdOptions)}</div>`;
}

/** Legacy fallback for notes written before data-ym-src existed. */
function htmlToContent(html: string): string {
  return unescapeHtml(html.replace(/<br\s*\/?>/gi, "\n"));
}

function extractContent(attrs: string, inner: string): string {
  const src = /data-ym-src="([^"]*)"/i.exec(attrs);
  if (src) return unescapeHtml(src[1]);
  return htmlToContent(inner);
}

function noteLabel(
  id:
    | "chat-note-title"
    | "chat-note-notice"
    | "chat-note-user-label"
    | "chat-note-assistant-label"
    | "sidebar-thinking-title",
  fallback: string,
): string {
  try {
    return getString(id);
  } catch {
    return fallback;
  }
}

/** ISO timestamp -> local "YYYY-MM-DD HH:mm"; empty string when unparsable. */
function formatNoteTs(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    ` ${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

/** Serialize messages to a managed Zotero note HTML document. */
export function serializeChatNote(
  msgs: ChatMessage[],
  itemKey?: string,
  svgImages?: Map<string, string>,
): string {
  const mdOptions: NoteMarkdownOptions | undefined = svgImages
    ? { svgImages }
    : undefined;
  const title = escapeHtml(noteLabel("chat-note-title", "杨梅助手 · 对话记录"));
  const notice = escapeHtml(
    noteLabel(
      "chat-note-notice",
      "此笔记由杨梅助手自动维护，手动修改可能在下次对话后被覆盖。",
    ),
  );
  const thinkingTitle = escapeHtml(
    noteLabel("sidebar-thinking-title", "思考过程"),
  );
  const userLabel = escapeHtml(noteLabel("chat-note-user-label", "提问"));
  const assistantLabel = escapeHtml(
    noteLabel("chat-note-assistant-label", "回答"),
  );

  const sections = msgs
    .map((msg) => {
      const role = msg.role === "assistant" ? "assistant" : "user";
      const ts = msg.ts ? ` data-ym-ts="${escapeHtml(msg.ts)}"` : "";
      const label = role === "assistant" ? assistantLabel : userLabel;
      const time = msg.ts ? formatNoteTs(msg.ts) : "";
      const heading =
        `<hr/><p><strong>${label}</strong>` +
        `${time ? ` · ${escapeHtml(time)}` : ""}</p>`;
      const body = contentBlock("data-ym-content", msg.content, mdOptions);
      // Zotero's note editor drops <details>/<summary>; a blockquote keeps
      // the thinking trace visually distinct while remaining editable.
      const thinking =
        role === "assistant" && msg.thinking
          ? `<blockquote data-ym-thinking><p><strong>${thinkingTitle}</strong></p>` +
            contentBlock("data-ym-thinking-body", msg.thinking, mdOptions) +
            `</blockquote>`
          : "";
      return `<section data-ym-role="${role}"${ts}>${heading}${body}${thinking}</section>`;
    })
    .join("\n");

  const itemAttr = itemKey ? ` data-ym-item-key="${escapeHtml(itemKey)}"` : "";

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

  const sectionRe = /<section\s+([^>]*)>([\s\S]*?)<\/section>/gi;
  const msgs: ChatMessage[] = [];

  let match: RegExpExecArray | null;
  while ((match = sectionRe.exec(html)) !== null) {
    const attrs = match[1];
    const inner = match[2];
    const roleMatch = /data-ym-role="(user|assistant)"/i.exec(attrs);
    if (!roleMatch) continue;
    const role = roleMatch[1] as "user" | "assistant";
    const tsMatch = /data-ym-ts="([^"]*)"/i.exec(attrs);
    const contentMatch =
      /<div\s+data-ym-content([^>]*)>([\s\S]*?)<\/div>/i.exec(inner);
    if (!contentMatch) continue;
    const thinkingMatch =
      /<div\s+data-ym-thinking-body([^>]*)>([\s\S]*?)<\/div>/i.exec(inner);

    const msg: ChatMessage = {
      role,
      content: extractContent(contentMatch[1], contentMatch[2]),
    };
    if (tsMatch?.[1]) msg.ts = unescapeHtml(tsMatch[1]);
    if (thinkingMatch) {
      const thinking = extractContent(thinkingMatch[1], thinkingMatch[2]);
      if (thinking) msg.thinking = thinking;
    }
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
      (host as any).relatedItems ?? (host as any).getRelatedItemKeys?.() ?? [];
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

async function findChatNoteBySearch(
  host: Zotero.Item,
): Promise<Zotero.Item | null> {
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

export async function ensureChatNote(
  parent: Zotero.Item,
): Promise<Zotero.Item> {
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

const SVG_FENCE_RE = /```svg\n([\s\S]*?)```/g;

function hashText(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

function collectSvgSources(msgs: ChatMessage[]): string[] {
  const seen = new Set<string>();
  for (const msg of msgs) {
    for (const text of [msg.content, msg.thinking ?? ""]) {
      let m: RegExpExecArray | null;
      SVG_FENCE_RE.lastIndex = 0;
      while ((m = SVG_FENCE_RE.exec(text)) !== null) {
        const src = m[1].trim();
        if (/^<svg[\s>]/i.test(src)) seen.add(src);
      }
    }
  }
  return [...seen];
}

/** Map data-ym-hash -> attachmentKey from imgs already stored in the note. */
function existingImageKeys(noteHtml: string): Map<string, string> {
  const map = new Map<string, string>();
  const imgRe = /<img\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(noteHtml)) !== null) {
    const tag = m[0];
    const hash = /data-ym-hash="([^"]+)"/i.exec(tag)?.[1];
    const key = /data-attachment-key="([^"]+)"/i.exec(tag)?.[1];
    if (hash && key) map.set(hash, key);
  }
  return map;
}

function attachmentImg(key: string, hash: string, w: number, h: number) {
  return (
    `<img class="ym-svg-img" data-attachment-key="${escapeHtml(key)}"` +
    ` data-ym-hash="${hash}" width="${Math.round(w)}" height="${Math.round(h)}" alt="SVG"/>`
  );
}

/**
 * Zotero notes only render PNG/JPEG embedded-image attachments; SVG data
 * URIs display abnormally. Rasterize each ```svg fence to PNG, import it as
 * an embedded image on the note, and return fence-source -> <img> HTML.
 */
async function prepareSvgImages(
  note: Zotero.Item,
  msgs: ChatMessage[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const sources = collectSvgSources(msgs);
  if (sources.length === 0) return map;

  const win = (Zotero as any).getMainWindow?.() as Window | undefined;
  const importImage = (Zotero.Attachments as any)?.importEmbeddedImage;
  if (!win || typeof importImage !== "function") return map;

  const reusable = existingImageKeys(note.getNote?.() ?? "");

  for (const src of sources) {
    const hash = hashText(src);
    try {
      const existingKey = reusable.get(hash);
      if (existingKey) {
        const att = Zotero.Items.getByLibraryAndKey(
          (note as any).libraryID,
          existingKey,
        );
        if (att) {
          const dims =
            /viewBox\s*=\s*"[\d.\s,+-]*?([\d.]+)[\s,]+([\d.]+)"/.exec(src);
          map.set(
            src,
            attachmentImg(
              existingKey,
              hash,
              dims ? Number(dims[1]) : 600,
              dims ? Number(dims[2]) : 400,
            ),
          );
          continue;
        }
      }

      const raster = await rasterizeSvgToPng(win, src);
      if (!raster) continue;
      const attachment = await importImage.call(Zotero.Attachments, {
        blob: raster.blob,
        parentItemID: note.id,
      });
      if (!attachment?.key) continue;
      map.set(
        src,
        attachmentImg(attachment.key, hash, raster.width, raster.height),
      );
    } catch (e: any) {
      Zotero.debug(`[杨梅] SVG 转笔记图片失败: ${e?.message || e}`);
    }
  }
  return map;
}

export async function saveChatToNote(
  itemKey: string,
  msgs: ChatMessage[],
  libraryID?: number,
): Promise<void> {
  const parent = resolveParentItem(itemKey, libraryID);
  if (!parent) return;
  const note = await ensureChatNote(parent);
  const svgImages = await prepareSvgImages(note, msgs);
  note.setNote(serializeChatNote(msgs, parent.key, svgImages));
  if (!note.hasTag?.(CHAT_NOTE_TAG)) {
    try {
      note.addTag(CHAT_NOTE_TAG);
    } catch {
      /* ignore */
    }
  }
  await note.saveTx();

  // Drop embedded-image attachments no longer referenced by the note body.
  try {
    await (Zotero as any).Notes?.deleteUnusedEmbeddedImages?.(note);
  } catch {
    /* best effort */
  }
}
