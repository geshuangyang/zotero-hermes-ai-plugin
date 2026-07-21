import type { ChatMessage } from "./types";

/** Derive a stable session key from paper metadata */
export function paperSessionKey(key: string, title: string): string {
  if (key) return key;
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash << 5) - hash + title.charCodeAt(i);
    hash |= 0;
  }
  return `title-${Math.abs(hash)}`;
}

/** True when session key is a real Zotero item key (safe to attach a child note). */
export function isPersistableItemKey(key: string): boolean {
  return Boolean(key) && !key.startsWith("title-");
}

/** Trim conversation history to a maximum length */
export function trimHistory(
  msgs: ChatMessage[],
  maxLen = 40,
  keepLen = 20,
): ChatMessage[] {
  if (msgs.length <= maxLen) return msgs;
  return msgs.slice(-keepLen);
}
