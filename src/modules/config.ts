import { getPref } from "../utils/prefs";
import { expandHomePath, getUserHomeDir, joinPath } from "../utils/path";

export type { BridgeReply, BridgeProgress } from "./types";
export { parseBridgeReply, parseBridgeProgress, uuidv4 } from "./bridgeProtocol";
export { expandHomePath } from "../utils/path";

export interface BridgePaths {
  bridgeDir: string;
  incomingDir: string;
  outgoingDir: string;
}

/** Resolve bridge directory paths from prefs */
export function getBridgePaths(): BridgePaths {
  const bridgeDir = expandHomePath(getPref("bridgeDir"));
  return {
    bridgeDir,
    incomingDir: joinPath(bridgeDir, "incoming"),
    outgoingDir: joinPath(bridgeDir, "outgoing"),
  };
}

/** Resolve Hermes CLI path from prefs with fallback */
export function getHermesPath(): string {
  const configured = getPref("hermesPath").trim();
  if (configured && !configured.includes("/")) {
    // bare command name, resolve via PATH at exec time
    return configured;
  }
  if (configured) {
    return expandHomePath(configured);
  }
  return joinPath(getUserHomeDir(), ".local", "bin", "hermes");
}

export function getQueryTimeout(): number {
  const timeout = getPref("queryTimeout");
  return timeout > 0 ? timeout : 180000;
}

export function getPollInterval(): number {
  const interval = getPref("pollInterval");
  return interval > 50 ? interval : 150;
}

export function isFastReplyMode(): boolean {
  return getPref("replyMode") === "fast";
}

/** Ensure bridge directories exist */
export async function ensureBridgeDirs(paths: BridgePaths): Promise<void> {
  for (const dir of [paths.bridgeDir, paths.incomingDir, paths.outgoingDir]) {
    if (await IOUtils.exists(dir)) continue;
    await IOUtils.makeDirectory(dir, { createAncestors: true });
  }
}

/** Remove a bridge file if it exists */
export async function removeBridgeFile(path: string): Promise<void> {
  try {
    if (await IOUtils.exists(path)) {
      await IOUtils.remove(path);
    }
  } catch (e: any) {
    Zotero.debug(`[杨梅] 删除桥接文件失败 ${path}: ${e.message}`);
  }
}
