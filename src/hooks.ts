// 杨梅 Zotero 插件 - 生命周期钩子

import { getString, initLocale } from "./utils/locale";
import { createZToolkit } from "./utils/ztoolkit";
import { config } from "../package.json";
import {
  refreshAllPanePaperInfo,
  setSelectedText,
  destroyAllChatPanels,
} from "./modules/sidebar";
import {
  openChatWindow,
  closeChatWindow,
  syncChatWindowContext,
} from "./modules/chatWindow";
import {
  getTextFromSelectionParams,
  isReaderTabActive,
} from "./modules/reader";
import { getReaderToolbarIconDataUrl } from "./utils/readerIcon";
import { registerPrefs, onPrefsLoad } from "./modules/preferenceScript";

let readerListenerRegistered = false;

function registerReaderListener() {
  if (readerListenerRegistered) return;
  readerListenerRegistered = true;

  try {
    Zotero.Reader.registerEventListener(
      "renderTextSelectionPopup",
      (event: any) => {
        const { doc, append, params, reader } = event;
        const selectedText = getTextFromSelectionParams(params, reader);
        if (!selectedText) return;

        const container = doc.createElement("div");
        const askBtn = doc.createElement("div");
        askBtn.textContent = getString("ask-yangmei");
        Object.assign(askBtn.style, {
          padding: "6px 12px",
          cursor: "pointer",
          fontSize: "12px",
          color: "#4a90d9",
          borderTop: "1px solid #e8e8e8",
          marginTop: "4px",
          userSelect: "none",
        });
        askBtn.addEventListener("click", () => {
          void openChatWindow(reader, { selection: selectedText });
        });
        container.appendChild(askBtn);
        append(container);
      },
      config.addonID,
    );

    Zotero.Reader.registerEventListener(
      "renderToolbar",
      (event: any) => {
        const { reader, doc, append } = event;
        const btn = doc.createElement("button");
        btn.className = "toolbar-button";
        btn.setAttribute("title", getString("reader-toolbar-open"));
        btn.setAttribute("tabindex", "-1");
        const img = doc.createElement("img");
        img.src = getReaderToolbarIconDataUrl();
        img.alt = getString("reader-tab-label");
        btn.appendChild(img);
        btn.addEventListener("click", () => {
          void openChatWindow(reader);
        });
        append(btn);
      },
      config.addonID,
    );
  } catch (e: any) {
    Zotero.debug(`[杨梅] 注册阅读器事件失败: ${e.message}`);
  }
}

async function onStartup() {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);

  initLocale();

  try {
    registerPrefs();
  } catch (e: any) {
    Zotero.debug(`[杨梅] 注册偏好设置失败: ${e.message}`);
  }

  registerReaderListener();

  await Promise.all(
    Zotero.getMainWindows().map((win) => onMainWindowLoad(win)),
  );

  addon.data.initialized = true;
}

async function onMainWindowLoad(win: _ZoteroTypes.MainWindow): Promise<void> {
  addon.data.ztoolkit = createZToolkit();
  win.MozXULElement.insertFTLIfNeeded(`${config.addonRef}-addon.ftl`);
}

async function onMainWindowUnload(win: Window): Promise<void> {
  ztoolkit.unregisterAll();
}

function onShutdown(): void {
  ztoolkit.unregisterAll();
  closeChatWindow();
  destroyAllChatPanels();
  addon.data.alive = false;
  readerListenerRegistered = false;
  // @ts-expect-error - Plugin instance is not typed
  delete Zotero[addon.data.config.addonInstance];
}

async function onNotify(
  event: string,
  type: string,
  _ids: Array<string | number>,
  _extraData: { [key: string]: any },
) {
  if (event !== "select" || type !== "tab") return;

  await syncChatWindowContext();

  for (const win of Zotero.getMainWindows()) {
    if (isReaderTabActive(win)) {
      await refreshAllPanePaperInfo();
    }
  }
}

function onPrefsEvent(type: string, data: { [key: string]: any }) {
  if (type === "load") {
    onPrefsLoad(data as { window: Window });
  }
}

function onShortcuts(_type: string) {}

function onDialogEvents(_type: string) {}

export default {
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  onNotify,
  onPrefsEvent,
  onShortcuts,
  onDialogEvents,
};
