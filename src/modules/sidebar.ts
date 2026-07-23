// 杨梅 Zotero 插件 - 聊天 UI 逻辑（独立窗口 iframe 内渲染）

import type { ChatMessage } from "./types";
import { sendQueryWithProgress, cancelActiveHermes } from "./bridge";
import { getCurrentPaper, getAnnotations } from "./reader";
import { getString } from "../utils/locale";
import { renderRichContent, renderRichContentFinal } from "../utils/richContent";
import { StreamRenderer } from "../utils/streamRenderer";
import { createHtmlElement } from "../utils/dom";
import { isPersistableItemKey, paperSessionKey, trimHistory } from "./session";
import { isFastReplyMode } from "./config";
import { loadChatFromNote, saveChatToNote } from "./chatNote";
import {
  checkHermes,
  classifyBridgeError,
  type HermesDoctorResult,
} from "./hermesDoctor";
import { setPref } from "../utils/prefs";
import type { FluentMessageId } from "../../typings/i10n";

export interface PaneState {
  paneUID: string;
  root: HTMLElement;
  body: HTMLElement;
  mainWin: Window;
  itemKey: string;
  libraryID: number;
  msgsByPaper: Map<string, ChatMessage[]>;
  currentPaperKey: string;
  sel: string;
  loading: boolean;
  paperTitle: string;
  hermesStatus?: HermesDoctorResult;
  refresh?: () => void;
}

const paneStates = new Map<string, PaneState>();
const itemToPaneUID = new Map<string, string>();
const pendingSelections = new Map<string, string>();
const streamRenderers = new Map<string, StreamRenderer>();
const thinkingThrottle = new Map<string, { text: string; at: number }>();
const saveChains = new Map<string, Promise<void>>();

function chatDoc(st: PaneState): Document {
  return st.root.ownerDocument!;
}

function qs(st: PaneState, sel: string): HTMLElement | null {
  return st.root.querySelector(sel);
}

function currentMsgs(st: PaneState): ChatMessage[] {
  if (!st.msgsByPaper.has(st.currentPaperKey)) {
    st.msgsByPaper.set(st.currentPaperKey, []);
  }
  return st.msgsByPaper.get(st.currentPaperKey)!;
}

function setText(el: HTMLElement, text: string) {
  el.textContent = text;
}

function setAttr(el: HTMLElement, name: string, value: string) {
  el.setAttribute(name, value);
}

function buildEmptyGuide(doc: Document, context?: Node | null): HTMLElement {
  const el = (tag: string) => createHtmlElement(doc, tag, context);
  const empty = el("div");
  empty.className = "ym-empty";
  const title = el("div");
  title.className = "ym-empty-title";
  setText(title, getString("empty-guide-title"));
  const body = el("div");
  body.className = "ym-empty-body";
  setText(body, getString("sidebar-empty-hint"));
  empty.appendChild(title);
  empty.appendChild(body);
  return empty;
}

function userFacingErrorMessage(err: unknown): string {
  const { code, message } = classifyBridgeError(err);
  const map: Record<string, FluentMessageId> = {
    "hermes-not-found": "error-hermes-not-found",
    "hermes-spawn": "error-hermes-spawn",
    "hermes-exit": "error-hermes-exit",
    "hermes-timeout": "error-hermes-timeout",
    "hermes-bad-reply": "error-hermes-bad-reply",
    "bridge-unwritable": "error-bridge-unwritable",
  };
  const id = map[code];
  if (id) {
    try {
      return getString(id);
    } catch {
      /* fall through */
    }
  }
  try {
    return getString("error-hermes-unknown", { args: { detail: message } });
  } catch {
    return `${getString("error-prefix")}: ${message}`;
  }
}

async function ensureHermesReady(st: PaneState): Promise<HermesDoctorResult> {
  const result = await checkHermes();
  st.hermesStatus = result;
  if (result.ok && result.resolvedPath?.includes("/")) {
    setPref("hermesPath", result.resolvedPath);
  }
  return result;
}

function buildChatRoot(doc: Document, context?: Node | null): HTMLElement {
  const el = (tag: string) => createHtmlElement(doc, tag, context);

  const root = el("div");
  root.className = "ym-chat-root";

  const head = el("div");
  head.className = "ym-head";

  const headTitle = el("div");
  headTitle.className = "ym-head-t";
  setText(headTitle, getString("header"));

  const headPaper = el("div");
  headPaper.className = "ym-head-p ym-paper-info";
  setText(headPaper, getString("sidebar-empty-paper"));

  head.appendChild(headTitle);
  head.appendChild(headPaper);

  const msgs = el("div");
  msgs.className = "ym-msgs";
  msgs.appendChild(buildEmptyGuide(doc, context));

  const foot = el("div");
  foot.className = "ym-foot";

  const sel = el("div");
  sel.className = "ym-sel";
  setAttr(sel, "title", getString("sidebar-clear-selection"));
  sel.style.display = "none";

  const row = el("div");
  row.className = "ym-row";

  const inp = el("input");
  inp.className = "ym-inp";
  setAttr(inp, "type", "text");
  setAttr(inp, "tabindex", "0");
  setAttr(inp, "placeholder", getString("sidebar-input-placeholder"));

  const btn = el("button");
  btn.className = "ym-btn";
  setText(btn, getString("sidebar-send"));

  row.appendChild(inp);
  row.appendChild(btn);
  foot.appendChild(sel);
  foot.appendChild(row);

  root.appendChild(head);
  root.appendChild(msgs);
  root.appendChild(foot);

  return root;
}

export function getPaneState(paneUID: string): PaneState | undefined {
  return paneStates.get(paneUID);
}

export function getPaneUIDForItemKey(itemKey: string): string | undefined {
  return itemToPaneUID.get(itemKey);
}

export function mountChatPanel(
  mount: HTMLElement,
  mainWin: Window,
  item: Zotero.Item,
  paneUID: string,
  refresh?: () => void,
): PaneState {
  let st = paneStates.get(paneUID);
  const doc = mount.ownerDocument ?? mainWin.document;
  if (!st) {
    const root = buildChatRoot(doc, mount);
    mount.replaceChildren(root);
    st = {
      paneUID,
      root,
      body: mount,
      mainWin,
      itemKey: item.key,
      libraryID: item.libraryID ?? 0,
      msgsByPaper: new Map(),
      currentPaperKey: "",
      sel: "",
      loading: false,
      paperTitle: "",
      refresh,
    };
    paneStates.set(paneUID, st);
    itemToPaneUID.set(item.key, paneUID);
    bindEvents(st);
    applyPendingSelection(st);
  } else {
    st.body = mount;
    st.mainWin = mainWin;
    st.itemKey = item.key;
    st.libraryID = item.libraryID ?? st.libraryID;
    st.refresh = refresh;
    if (!mount.contains(st.root)) {
      mount.replaceChildren(st.root);
    }
    itemToPaneUID.set(item.key, paneUID);
    applyPendingSelection(st);
  }

  void refreshPaperInfo(st);
  void ensureHermesReady(st).then((result) => {
    if (!result.ok && currentMsgs(st).length === 0) {
      const msgsEl = qs(st, ".ym-msgs");
      const body = msgsEl?.querySelector(".ym-empty-body");
      if (body) {
        body.textContent =
          userFacingErrorMessage(new Error(result.detail || result.code)) +
          "\n\n" +
          getString("sidebar-empty-hint");
      }
    }
  });
  return st;
}

function applyPendingSelection(st: PaneState) {
  const pending = pendingSelections.get(st.itemKey);
  if (!pending) return;
  pendingSelections.delete(st.itemKey);
  st.sel = pending;
  const el = qs(st, ".ym-sel");
  if (el) {
    const preview =
      pending.substring(0, 50) + (pending.length > 50 ? "..." : "");
    el.textContent = `${getString("sidebar-selected-prefix")} "${preview}"`;
    el.style.display = "block";
  }
}

function bindEvents(st: PaneState) {
  const inp = qs(st, ".ym-inp") as HTMLInputElement | null;
  const btn = qs(st, ".ym-btn");

  btn?.addEventListener("click", () => doSend(st));

  if (inp) {
    inp.addEventListener("keydown", (e: Event) => {
      const ev = e as KeyboardEvent;
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        doSend(st);
      }
    });
  }

  qs(st, ".ym-sel")?.addEventListener("click", () => {
    st.sel = "";
    const el = qs(st, ".ym-sel");
    if (el) el.style.display = "none";
  });
}

export function setSelectedText(text: string, reader?: any) {
  const item = reader?._item ?? reader?.item;
  const paneUID = item ? itemToPaneUID.get(item.key) : undefined;
  const st = paneUID ? paneStates.get(paneUID) : undefined;
  if (!st) {
    if (item?.key && text) {
      pendingSelections.set(item.key, text);
    }
    return;
  }

  st.sel = text;
  const el = qs(st, ".ym-sel");
  if (el && text) {
    const preview = text.substring(0, 50) + (text.length > 50 ? "..." : "");
    el.textContent = `${getString("sidebar-selected-prefix")} "${preview}"`;
    el.style.display = "block";
  }

  const inp = qs(st, ".ym-inp") as HTMLInputElement | null;
  inp?.focus();
}

async function switchPaperSession(st: PaneState, paperKey: string) {
  if (st.currentPaperKey === paperKey) return;
  st.currentPaperKey = paperKey;
  if (!st.msgsByPaper.has(paperKey)) {
    st.msgsByPaper.set(paperKey, []);
  }
  const msgs = st.msgsByPaper.get(paperKey)!;
  if (msgs.length === 0 && isPersistableItemKey(paperKey)) {
    try {
      const loaded = await loadChatFromNote(paperKey, st.libraryID);
      if (loaded.length > 0) {
        st.msgsByPaper.set(paperKey, loaded);
      }
    } catch (e: any) {
      Zotero.debug(`[杨梅] 从笔记恢复对话失败: ${e?.message || e}`);
    }
  }
  renderMessages(st);
}

function appendAssistantMessage(
  doc: Document,
  parent: HTMLElement,
  msg: ChatMessage,
) {
  if (msg.thinking) {
    const thinking = createHtmlElement(doc, "details");
    thinking.className = "ym-thinking";
    const summary = createHtmlElement(doc, "summary");
    summary.textContent = getString("sidebar-thinking-title");
    const thinkingBody = createHtmlElement(doc, "div");
    thinkingBody.className = "ym-thinking-body";
    thinking.appendChild(summary);
    thinking.appendChild(thinkingBody);
    parent.appendChild(thinking);
    void renderRichContentFinal(doc, thinkingBody, msg.thinking);

    const answer = createHtmlElement(doc, "div");
    parent.appendChild(answer);
    void renderRichContentFinal(doc, answer, msg.content);
  } else {
    setAssistantContent(parent, msg.content);
  }
}

function renderMessages(st: PaneState) {
  const msgsEl = qs(st, ".ym-msgs");
  if (!msgsEl) return;

  const doc = chatDoc(st);
  msgsEl.replaceChildren();
  const msgs = currentMsgs(st);
  if (msgs.length === 0) {
    msgsEl.appendChild(buildEmptyGuide(doc));
    return;
  }

  for (const msg of msgs) {
    const div = createHtmlElement(doc, "div");
    div.className = `ym-msg ym-${msg.role === "user" ? "u" : "a"}`;
    if (msg.role === "assistant") {
      appendAssistantMessage(doc, div, msg);
    } else {
      div.textContent = msg.content;
    }
    msgsEl.appendChild(div);
  }
  scrollMessages(st);
}

function persistChat(st: PaneState) {
  const paperKey = st.currentPaperKey;
  if (!isPersistableItemKey(paperKey)) return;
  const msgs = [...currentMsgs(st)];
  const libraryID = st.libraryID;
  const prev = saveChains.get(st.paneUID) ?? Promise.resolve();
  const next = prev
    .then(() => saveChatToNote(paperKey, msgs, libraryID))
    .catch((e: any) => {
      const msg = e?.message || String(e);
      Zotero.logError?.(new Error(`[杨梅] 保存对话笔记失败: ${msg}`));
      Zotero.debug(`[杨梅] 保存对话笔记失败: ${msg}`);
    });
  saveChains.set(st.paneUID, next);
}

function scrollMessages(st: PaneState) {
  const msgsEl = qs(st, ".ym-msgs");
  if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
}

async function doSend(st: PaneState) {
  if (st.loading) return;

  const inp = qs(st, ".ym-inp") as HTMLInputElement;
  if (!inp) return;
  const q = inp.value.trim();
  if (!q) return;
  inp.value = "";

  const selText = st.sel;
  const fullQ = selText ? `关于: "${selText}"\n\n${q}` : q;

  st.sel = "";
  const selEl = qs(st, ".ym-sel");
  if (selEl) selEl.style.display = "none";

  await cancelActiveHermes();
  setLoading(st, true);

  try {
    const doctor = await ensureHermesReady(st);
    if (!doctor.ok) {
      throw new Error(doctor.detail || doctor.code);
    }

    const paper = await getCurrentPaper(st.mainWin);
    if (paper) {
      st.paperTitle = paper.title;
      if (paper.libraryID) st.libraryID = paper.libraryID;
      updatePaperInfo(st, paper.title);
      await switchPaperSession(st, paperSessionKey(paper.key, paper.title));
    }

    const msgs = currentMsgs(st);
    addMsg(st, "u", fullQ);

    const annots = await getAnnotations(st.mainWin);
    startStreamingReply(st);

    const reply = await sendQueryWithProgress(
      {
        paper: paper || {
          title: getString("unknown-paper"),
          authors: "",
          year: "",
          abstract: "",
          key: "",
          libraryID: st.libraryID || 0,
          url: "",
        },
        selected_text: selText || undefined,
        annotations: annots.length > 0 ? annots : undefined,
        question: fullQ,
        history: msgs.slice(-10),
      },
      {
        onProgress: (progress) => {
          updateStreamingReply(st, progress.status, progress.thinking);
        },
        onPartialAnswer: (text) => {
          streamRenderers.get(st.paneUID)?.update(text);
        },
      },
    );

    await finalizeStreamingReply(st, reply.answer);
    if (!isFastReplyMode() && reply.knowledge_saved?.length) {
      addKnowledgeTags(st, reply.knowledge_saved);
    }
  } catch (e: any) {
    removeStreamingReply(st);
    addMsg(st, "a", userFacingErrorMessage(e));
  } finally {
    setLoading(st, false);
  }
}

function startStreamingReply(st: PaneState) {
  const msgsEl = qs(st, ".ym-msgs");
  if (!msgsEl) return;
  qs(st, ".ym-loader")?.remove();

  const doc = chatDoc(st);
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-msg ym-a ym-streaming ym-streaming-wrap";

  const status = createHtmlElement(doc, "div");
  status.className = "ym-status ym-streaming-status";
  status.textContent = getString("sidebar-status-start");

  const thinking = createHtmlElement(doc, "details");
  thinking.className = "ym-thinking ym-streaming-thinking";
  thinking.style.display = "none";

  const summary = createHtmlElement(doc, "summary");
  summary.textContent = getString("sidebar-thinking-title");
  const thinkingBody = createHtmlElement(doc, "div");
  thinkingBody.className = "ym-thinking-body ym-streaming-thinking-body";
  thinking.appendChild(summary);
  thinking.appendChild(thinkingBody);

  const answer = createHtmlElement(doc, "div");
  answer.className = "ym-streaming-answer";

  wrap.appendChild(status);
  wrap.appendChild(thinking);
  wrap.appendChild(answer);
  msgsEl.appendChild(wrap);
  scrollMessages(st);

  const renderer = new StreamRenderer(answer, () => scrollMessages(st));
  streamRenderers.set(st.paneUID, renderer);
}

async function finalizeStreamingReply(st: PaneState, content: string) {
  const wrap = qs(st, ".ym-streaming-wrap");
  const renderer = streamRenderers.get(st.paneUID);

  qs(st, ".ym-streaming-status")?.remove();

  const thinkingEl = qs(st, ".ym-streaming-thinking") as
    | HTMLDetailsElement
    | null;
  const thinkingBody = qs(st, ".ym-streaming-thinking-body");
  const cachedThinking = thinkingThrottle.get(st.paneUID)?.text;
  if (thinkingEl && thinkingBody && cachedThinking) {
    await renderRichContentFinal(chatDoc(st), thinkingBody, cachedThinking);
    thinkingEl.open = false;
    thinkingEl.classList.remove("ym-streaming-thinking");
    thinkingBody.classList.remove("ym-streaming-thinking-body");
  } else if (thinkingEl && !cachedThinking) {
    // No thinking content arrived — hide empty shell
    thinkingEl.remove();
  }
  thinkingThrottle.delete(st.paneUID);

  const answerEl = qs(st, ".ym-streaming-answer");
  if (answerEl && renderer) {
    await renderer.finalize(content);
  } else if (answerEl) {
    await renderRichContentFinal(chatDoc(st), answerEl, content);
  }

  renderer?.destroy();
  streamRenderers.delete(st.paneUID);

  if (wrap) {
    wrap.classList.remove("ym-streaming");
    wrap.classList.add("ym-streaming-done");
    wrap.classList.remove("ym-streaming-wrap");
  }

  const msgs = currentMsgs(st);
  const assistantMsg: ChatMessage = {
    role: "assistant",
    content,
    ts: new Date().toISOString(),
  };
  if (cachedThinking) assistantMsg.thinking = cachedThinking;
  msgs.push(assistantMsg);
  st.msgsByPaper.set(st.currentPaperKey, trimHistory(msgs));
  persistChat(st);

  scrollMessages(st);
}

function updateStreamingReply(
  st: PaneState,
  status: string,
  thinking?: string,
) {
  const statusEl = qs(st, ".ym-streaming-status");
  if (statusEl) statusEl.textContent = status;

  if (thinking) {
    const thinkingEl = qs(st, ".ym-streaming-thinking");
    const bodyEl = qs(st, ".ym-streaming-thinking-body");
    if (thinkingEl) thinkingEl.style.display = "block";
    if (bodyEl) {
      const now = Date.now();
      const prev = thinkingThrottle.get(st.paneUID);
      if (
        !prev ||
        prev.text !== thinking ||
        now - prev.at >= 80
      ) {
        renderRichContent(chatDoc(st), bodyEl, thinking, {
          mode: "stream",
        });
        thinkingThrottle.set(st.paneUID, { text: thinking, at: now });
      }
    }
  }

  scrollMessages(st);
}

function removeStreamingReply(st: PaneState) {
  streamRenderers.get(st.paneUID)?.destroy();
  streamRenderers.delete(st.paneUID);
  thinkingThrottle.delete(st.paneUID);
  qs(st, ".ym-streaming-wrap")?.remove();
}

function setAssistantContent(el: HTMLElement, content: string) {
  void renderRichContentFinal(el.ownerDocument!, el, content);
}

function addKnowledgeTags(st: PaneState, tags: string[]) {
  const msgsEl = qs(st, ".ym-msgs");
  if (!msgsEl) return;
  const doc = chatDoc(st);
  const div = createHtmlElement(doc, "div");
  div.className = "ym-msg ym-s";
  for (const k of tags) {
    const span = createHtmlElement(doc, "span");
    span.className = "ym-tag";
    span.textContent = `${getString("memory-saved-prefix")} ${k}`;
    div.appendChild(span);
    div.appendChild(doc.createTextNode(" "));
  }
  msgsEl.appendChild(div);
  scrollMessages(st);
}

function addMsg(st: PaneState, role: "u" | "a", content: string) {
  const msgsEl = qs(st, ".ym-msgs");
  if (!msgsEl) return;

  const empty = msgsEl.querySelector(".ym-empty");
  if (empty) empty.remove();

  const doc = chatDoc(st);
  const div = createHtmlElement(doc, "div");
  div.className = `ym-msg ym-${role}`;
  if (role === "a") {
    setAssistantContent(div, content);
  } else {
    div.textContent = content;
  }
  msgsEl.appendChild(div);
  scrollMessages(st);

  const msgs = currentMsgs(st);
  msgs.push({
    role: role === "u" ? "user" : "assistant",
    content,
    ts: new Date().toISOString(),
  });
  st.msgsByPaper.set(st.currentPaperKey, trimHistory(msgs));
}

function setLoading(st: PaneState, v: boolean) {
  st.loading = v;

  const btn = qs(st, ".ym-btn") as HTMLButtonElement;
  const inp = qs(st, ".ym-inp") as HTMLInputElement;
  if (btn) {
    btn.disabled = v;
    btn.textContent = v
      ? getString("sidebar-thinking")
      : getString("sidebar-send");
  }
  if (inp) inp.disabled = v;

  const msgsEl = qs(st, ".ym-msgs");
  if (!msgsEl) return;

  if (v) {
    const loader = createHtmlElement(chatDoc(st), "div");
    loader.className = "ym-msg ym-s ym-load ym-loader";
    loader.textContent = getString("sidebar-loading");
    msgsEl.appendChild(loader);
    scrollMessages(st);
  } else {
    qs(st, ".ym-loader")?.remove();
  }
}

function updatePaperInfo(st: PaneState, title: string) {
  const el = qs(st, ".ym-paper-info");
  if (el) el.textContent = title;
}

async function refreshPaperInfo(st: PaneState) {
  const paper = await getCurrentPaper(st.mainWin);
  if (paper) {
    st.paperTitle = paper.title;
    if (paper.libraryID) st.libraryID = paper.libraryID;
    updatePaperInfo(st, paper.title);
    await switchPaperSession(st, paperSessionKey(paper.key, paper.title));
  }
}

export async function refreshAllPanePaperInfo() {
  for (const st of paneStates.values()) {
    await refreshPaperInfo(st);
  }
}

export function destroyChatPanel(paneUID: string) {
  streamRenderers.get(paneUID)?.destroy();
  streamRenderers.delete(paneUID);
  saveChains.delete(paneUID);
  thinkingThrottle.delete(paneUID);
  const st = paneStates.get(paneUID);
  if (st) {
    itemToPaneUID.delete(st.itemKey);
    paneStates.delete(paneUID);
  }
}

export function destroyAllChatPanels() {
  cancelActiveHermes();
  for (const paneUID of [...paneStates.keys()]) {
    destroyChatPanel(paneUID);
  }
}
