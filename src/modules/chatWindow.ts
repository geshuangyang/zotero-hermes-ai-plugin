// 杨梅 Zotero 插件 - 独立聊天窗口

import { config } from "../../package.json";
import { getString } from "../utils/locale";
import { getMainWindowFromReader } from "../utils/dom";
import {
  destroyChatPanel,
  getPaneState,
  mountChatPanel,
  refreshAllPanePaperInfo,
  setSelectedText,
} from "./sidebar";
import { getActiveReaderWindow, resolveBibliographicItem } from "./reader";

export const CHAT_PANE_UID = "yangmei-chat-window";

let chatWindow: Window | null = null;

export function isChatWindowAlive(): boolean {
  return !!(chatWindow && !chatWindow.closed);
}

export function getChatWindow(): Window | null {
  return isChatWindowAlive() ? chatWindow : null;
}

function getReaderItem(reader: any): Zotero.Item | null {
  const raw = reader?._item ?? reader?.item;
  if (!raw) return null;
  return resolveBibliographicItem(raw) as Zotero.Item;
}

async function getItemForReader(reader?: any): Promise<Zotero.Item | null> {
  const fromReader = reader ? getReaderItem(reader) : null;
  if (fromReader) return fromReader;

  try {
    const activeReader = await ztoolkit.Reader.getReader();
    return getReaderItem(activeReader);
  } catch {
    return null;
  }
}

function getMainWin(reader?: any): Window | null {
  if (reader) {
    const win = getMainWindowFromReader(reader);
    if (win) return win;
  }
  return getActiveReaderWindow();
}

async function waitForIframeDoc(win: Window): Promise<Document> {
  const frame = win.document.getElementById(
    "ym-chat-frame",
  ) as HTMLIFrameElement | null;
  if (!frame) {
    throw new Error("chat iframe not found");
  }

  if (
    frame.contentDocument?.readyState === "complete" &&
    frame.contentDocument.querySelector(".ym-chat-mount")
  ) {
    return frame.contentDocument;
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("chat iframe load timeout"));
    }, 10000);

    const done = () => {
      const doc = frame.contentDocument;
      if (doc?.querySelector(".ym-chat-mount")) {
        clearTimeout(timeout);
        resolve(doc);
      }
    };

    frame.addEventListener("load", done, { once: true });
    if (frame.contentDocument) {
      done();
    }
  });
}

async function mountChatInWindow(
  win: Window,
  mainWin: Window,
  item: Zotero.Item,
): Promise<void> {
  const iframeDoc = await waitForIframeDoc(win);
  const mount = iframeDoc.querySelector(".ym-chat-mount") as HTMLElement | null;
  if (!mount) {
    throw new Error("chat mount not found");
  }
  mountChatPanel(mount, mainWin, item, CHAT_PANE_UID);
}

export async function openChatWindow(
  reader?: any,
  options?: { selection?: string },
): Promise<boolean> {
  const mainWin = getMainWin(reader);
  if (!mainWin) {
    new ztoolkit.ProgressWindow(getString("header"))
      .createLine({
        text: getString("chat-no-reader"),
        type: "default",
      })
      .show();
    return false;
  }

  const item = await getItemForReader(reader);
  if (!item) {
    new ztoolkit.ProgressWindow(getString("header"))
      .createLine({
        text: getString("chat-no-paper"),
        type: "default",
      })
      .show();
    return false;
  }

  if (isChatWindowAlive()) {
    chatWindow!.focus();
    await mountChatInWindow(chatWindow!, mainWin, item);
    if (options?.selection) {
      setSelectedText(options.selection, reader);
    } else {
      await refreshAllPanePaperInfo();
    }
    return true;
  }

  const dialogData = {
    loadLock: Zotero.Promise.defer(),
  };

  chatWindow = ztoolkit.getGlobal("openDialog")(
    `chrome://${config.addonRef}/content/chat-window.xhtml`,
    `${config.addonRef}-chat-window`,
    "chrome,extrachrome,resizable=yes,scrollbars,status,dialog=no,width=420,height=640",
    dialogData,
  ) as Window | null;

  if (!chatWindow) return false;

  try {
    await dialogData.loadLock.promise;
    await mountChatInWindow(chatWindow, mainWin, item);

    chatWindow.addEventListener(
      "unload",
      () => {
        destroyChatPanel(CHAT_PANE_UID);
        chatWindow = null;
      },
      { once: true },
    );

    if (options?.selection) {
      setSelectedText(options.selection, reader);
    }

    return true;
  } catch (e: any) {
    Zotero.debug(`[杨梅] 打开聊天窗口失败: ${e?.message || e}`);
    chatWindow?.close();
    chatWindow = null;
    return false;
  }
}

export function closeChatWindow(): void {
  if (isChatWindowAlive()) {
    chatWindow!.close();
  }
  chatWindow = null;
}

export async function syncChatWindowContext(): Promise<void> {
  if (!isChatWindowAlive()) return;

  const mainWin = getActiveReaderWindow();
  if (!mainWin) return;

  const st = getPaneState(CHAT_PANE_UID);
  if (st) {
    st.mainWin = mainWin;
    await refreshAllPanePaperInfo();
  }
}
