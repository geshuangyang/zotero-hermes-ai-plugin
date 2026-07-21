// 杨梅 Zotero 插件 - PDF 阅读器交互模块
// 负责获取论文上下文、选中文本、标注信息

import type { PaperContext, Annotation } from "./types";
import { getMainWindowFromReader as getMainWindowFromReaderDom } from "../utils/dom";

export { getMainWindowFromReaderDom as getMainWindowFromReader };

function getReaderItem(reader: any): any {
  return reader.item ?? reader._item ?? null;
}

/**
 * Reader items are usually PDF attachments, which cannot have child notes.
 * Resolve to the parent bibliographic item when present.
 */
export function resolveBibliographicItem(item: any): any {
  if (!item) return null;
  try {
    if (item.isAttachment?.()) {
      const parentID = item.parentItemID ?? item.parentID;
      if (parentID) {
        const parent = Zotero.Items.get(parentID);
        if (parent) return parent;
      }
    }
    if (item.isNote?.()) {
      const parentID = item.parentItemID ?? item.parentID;
      if (parentID) {
        const parent = Zotero.Items.get(parentID);
        if (parent) return parent;
      }
    }
  } catch {
    /* keep original */
  }
  return item;
}

/** 获取当前打开的论文元数据 */
export async function getCurrentPaper(
  win?: Window,
): Promise<PaperContext | null> {
  try {
    const reader = await getReaderForWindow(win);
    if (!reader) return null;

    const raw = getReaderItem(reader);
    if (!raw) return null;
    const item = resolveBibliographicItem(raw);
    if (!item) return null;

    const itemData = item.toJSON();
    return {
      title: itemData.title || item.getField("title") || "未知标题",
      authors: extractAuthors(item),
      year: item.getField("year") || "",
      abstract: item.getField("abstractNote") || "",
      key: itemData.key || item.key || "",
      libraryID: item.libraryID ?? itemData.libraryID ?? 0,
      url: item.getField("url") || "",
    };
  } catch (e: any) {
    Zotero.debug(`[杨梅] 获取论文信息失败: ${e.message}`);
    return null;
  }
}

/** 提取作者列表 */
function extractAuthors(item: any): string {
  try {
    const creators = item.getCreators?.() || [];
    const authorNames = creators
      .filter((c: any) => c.creatorType === "author")
      .map((c: any) => `${c.lastName || ""} ${c.firstName || ""}`.trim())
      .filter((n: string) => n.length > 0);
    return (
      authorNames.slice(0, 5).join(", ") +
      (authorNames.length > 5 ? " 等" : "")
    );
  } catch {
    return "";
  }
}

async function getReaderForWindow(win?: Window): Promise<any | null> {
  if (win) {
    const ZoteroTabs = (win as any).Zotero_Tabs;
    const selectedTab = ZoteroTabs?.selectedType;
    if (selectedTab !== "reader") return null;
  }
  return ztoolkit.Reader.getReader();
}

/** 获取 PDF 当前选中的文本 */
export async function getSelectedText(): Promise<string> {
  try {
    const reader = await ztoolkit.Reader.getReader();
    if (!reader) return "";

    const win = reader._iframeWindow ?? (reader as any)._iframeWindow;
    if (!win) return "";

    const selection = win.getSelection?.();
    if (selection && selection.toString().trim()) {
      return selection.toString().trim();
    }

    return "";
  } catch (e: any) {
    Zotero.debug(`[杨梅] 获取选中文本失败: ${e.message}`);
    return "";
  }
}

/** 获取当前 PDF 的标注列表 */
export async function getAnnotations(win?: Window): Promise<Annotation[]> {
  try {
    const reader = await getReaderForWindow(win);
    if (!reader) return [];

    const annotations: Annotation[] = [];
    const item = getReaderItem(reader);

    if (item?.getAnnotations) {
      const annots = item.getAnnotations();
      for (const annot of annots) {
        annotations.push({
          type: annot.annotationType || "highlight",
          text: annot.annotationText || annot.annotationComment || "",
          color: annot.annotationColor || "",
          comment: annot.annotationComment || "",
        });
      }
    }

    return annotations;
  } catch (e: any) {
    Zotero.debug(`[杨梅] 获取标注失败: ${e.message}`);
    return [];
  }
}

/** 检测当前标签页是否为阅读器 */
export function isReaderTabActive(win?: Window): boolean {
  const targetWin = win ?? Zotero.getMainWindow();
  if (!targetWin) return false;
  const ZoteroTabs = (targetWin as any).Zotero_Tabs;
  return ZoteroTabs?.selectedType === "reader";
}

/** 从阅读器事件 params 提取选中文本 */
export function getTextFromSelectionParams(
  params: any,
  reader?: any,
): string {
  const fromParams =
    params?.text?.trim() || params?.annotation?.text?.trim() || "";
  if (fromParams) return fromParams;

  try {
    const primaryView =
      reader?._iframeWindow?.wrappedJSObject?._reader?._primaryView;
    const ranges = primaryView?._selectionRanges;
    if (Array.isArray(ranges) && ranges.length > 0) {
      const text = ranges
        .map((r: any) => r?.text || "")
        .join(" ")
        .trim();
      if (text) return text;
    }
  } catch {
    // ignore private API access errors
  }

  return "";
}

/** 查找包含活动阅读器的窗口 */
export function getActiveReaderWindow(): Window | null {
  for (const win of Zotero.getMainWindows()) {
    if (isReaderTabActive(win)) return win;
  }
  return Zotero.getMainWindow();
}
