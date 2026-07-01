import type { BridgeReply, BridgeProgress } from "./types";

/** Generate UUID v4 */
export function uuidv4(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Parse bridge progress JSON (tolerates partial writes) */
export function parseBridgeProgress(content: string): BridgeProgress {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("无效的 progress JSON");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("无效的 progress 格式");
  }

  const p = parsed as Record<string, unknown>;
  const status = typeof p.status === "string" ? p.status : "processing";

  return {
    status,
    thinking: typeof p.thinking === "string" ? p.thinking : undefined,
    partial_answer:
      typeof p.partial_answer === "string" ? p.partial_answer : undefined,
    updated_at:
      typeof p.updated_at === "string"
        ? p.updated_at
        : new Date().toISOString(),
  };
}

/** Parse and validate a bridge reply JSON payload */
export function parseBridgeReply(content: string): BridgeReply {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("杨梅返回了无效的 JSON 回复");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("杨梅返回了无效的回复格式");
  }

  const reply = parsed as Record<string, unknown>;
  const answer = reply.answer;
  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("杨梅回复缺少有效 answer 字段");
  }

  return {
    id: typeof reply.id === "string" ? reply.id : "",
    query_id: typeof reply.query_id === "string" ? reply.query_id : "",
    timestamp:
      typeof reply.timestamp === "string"
        ? reply.timestamp
        : new Date().toISOString(),
    answer,
    knowledge_saved: Array.isArray(reply.knowledge_saved)
      ? reply.knowledge_saved.filter((k): k is string => typeof k === "string")
      : [],
    related_memories: Array.isArray(reply.related_memories)
      ? reply.related_memories.filter((m): m is string => typeof m === "string")
      : [],
  };
}
