/** Resolve the user's home directory in the Zotero plugin runtime */
export function getUserHomeDir(): string {
  try {
    const home = PathUtils?.homeDir;
    if (typeof home === "string" && home.length > 0) {
      return home;
    }
  } catch {
    // fall through
  }

  try {
    const dirSvc = Components.classes[
      "@mozilla.org/file/directory_service;1"
    ].getService(Ci.nsIProperties);
    const file = dirSvc.get("Home", Ci.nsIFile) as nsIFile;
    if (file?.path) return file.path;
  } catch (e: any) {
    Zotero.debug(`[杨梅] 获取 Home 目录失败: ${e.message}`);
  }

  throw new Error("无法获取用户主目录");
}

/** Join path segments, with fallback when PathUtils.join fails */
export function joinPath(base: string, ...parts: string[]): string {
  try {
    return parts.reduce(
      (acc, part) => PathUtils.join(acc, part),
      base,
    );
  } catch {
    const joined = [base, ...parts]
      .map((p) => p.replace(/\\/g, "/"))
      .join("/")
      .replace(/\/+/g, "/");
    return joined;
  }
}

/** Expand ~ prefix to an absolute path */
export function expandHomePath(path: string, homeDir?: string): string {
  const trimmed = path.trim();
  if (!trimmed) {
    return joinPath(homeDir ?? getUserHomeDir(), ".hermes", "zotero-bridge");
  }

  const home = homeDir ?? getUserHomeDir();

  if (trimmed.startsWith("~/")) {
    return joinPath(home, trimmed.slice(2));
  }
  if (trimmed === "~") {
    return home;
  }
  return trimmed;
}
