import { config } from "../../package.json";

let cachedDataUrl: string | null = null;

/** PNG icon as data: URL — safe for resource://zotero/reader (chrome:// is blocked). */
export function getReaderToolbarIconDataUrl(): string {
  if (cachedDataUrl) return cachedDataUrl;

  const iconUrl = `chrome://${config.addonRef}/content/icons/favicon@0.5x.png`;
  try {
    const { NetUtil } = ChromeUtils.importESModule(
      "resource://gre/modules/NetUtil.sys.mjs",
    );
    const channel = Services.io.newChannel(
      iconUrl,
      null,
      null,
    ) as nsIChannel;
    const stream = channel.open();
    const raw = NetUtil.readInputStream(stream, stream.available());
    stream.close();

    const arr =
      raw instanceof Uint8Array
        ? raw
        : new Uint8Array(
            [...String(raw)].map((c) => c.charCodeAt(0) & 0xff),
          );
    let bin = "";
    for (let i = 0; i < arr.length; i++) {
      bin += String.fromCharCode(arr[i]);
    }
    cachedDataUrl = `data:image/png;base64,${btoa(bin)}`;
  } catch (e: any) {
    Zotero.debug(`[杨梅] 阅读器图标加载失败: ${e?.message || e}`);
    cachedDataUrl =
      "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#c41e3a"/><text x="8" y="11" text-anchor="middle" fill="white" font-size="8" font-family="sans-serif">梅</text></svg>',
      );
  }
  return cachedDataUrl;
}
