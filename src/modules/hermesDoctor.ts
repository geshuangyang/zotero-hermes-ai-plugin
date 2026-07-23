/**
 * Resolve and smoke-check the Hermes CLI for macOS GUI Zotero
 * (minimal PATH often hides ~/.local/bin).
 */

import { getHermesPath, getBridgePaths, ensureBridgeDirs } from "./config";
import { expandHomePath, getUserHomeDir, joinPath } from "../utils/path";

export type HermesDoctorCode =
  | "ok"
  | "not_found"
  | "not_executable"
  | "bridge_unwritable"
  | "probe_failed";

export interface HermesDoctorResult {
  ok: boolean;
  code: HermesDoctorCode;
  /** Absolute path recommended for prefs / spawn, when known. */
  resolvedPath?: string;
  detail?: string;
}

const CANDIDATE_RELATIVE = [
  [".local", "bin", "hermes"],
  [".hermes", "bin", "hermes"],
  ["bin", "hermes"],
];

async function pathExists(path: string): Promise<boolean> {
  try {
    return await IOUtils.exists(path);
  } catch {
    return false;
  }
}

function getSubprocess(): any | null {
  try {
    return ChromeUtils.importESModule(
      "resource://gre/modules/Subprocess.sys.mjs",
    ).Subprocess;
  } catch {
    return null;
  }
}

async function runCapture(
  command: string,
  args: string[],
  timeoutMs = 5000,
): Promise<{ exitCode: number; stdout: string }> {
  const Subprocess = getSubprocess();
  if (!Subprocess) {
    throw new Error("Subprocess unavailable");
  }
  const proc = await Subprocess.call({
    command,
    arguments: args,
    stderr: "pipe",
    stdout: "pipe",
    environmentAppend: true,
  });
  const readAll = async (pipe: any) => {
    let out = "";
    try {
      while (true) {
        const chunk = await pipe.readString();
        if (!chunk) break;
        out += chunk;
      }
    } catch {
      /* closed */
    }
    return out;
  };
  const stdoutP = readAll(proc.stdout);
  const stderrP = readAll(proc.stderr);
  const waitP = proc.wait();
  const raced = await Promise.race([
    Promise.all([waitP, stdoutP, stderrP]).then(([r, stdout]) => ({
      exitCode: r?.exitCode ?? 0,
      stdout: stdout || "",
    })),
    Zotero.Promise.delay(timeoutMs).then(() => {
      try {
        proc.kill();
      } catch {
        /* ignore */
      }
      throw new Error("probe timeout");
    }),
  ]);
  return raced;
}

async function whichHermes(): Promise<string | null> {
  try {
    const r = await runCapture("/bin/zsh", ["-lc", "command -v hermes"]);
    const line = r.stdout.trim().split("\n")[0]?.trim();
    if (line && line.includes("/")) return line;
  } catch {
    /* try bash */
  }
  try {
    const r = await runCapture("/bin/bash", ["-lc", "command -v hermes"]);
    const line = r.stdout.trim().split("\n")[0]?.trim();
    if (line && line.includes("/")) return line;
  } catch {
    /* ignore */
  }
  return null;
}

/** Expand prefs path and search common install locations + login-shell which. */
export async function resolveHermesExecutable(): Promise<string | null> {
  const configured = getHermesPath().trim();
  const expanded = expandHomePath(configured);

  if (expanded.includes("/")) {
    if (await pathExists(expanded)) return expanded;
  }

  const fromWhich = await whichHermes();
  if (fromWhich && (await pathExists(fromWhich))) return fromWhich;

  const home = getUserHomeDir();
  for (const parts of CANDIDATE_RELATIVE) {
    const candidate = joinPath(home, ...parts);
    if (await pathExists(candidate)) return candidate;
  }

  if (configured && !configured.includes("/")) return configured;
  return null;
}

/**
 * Check Hermes path + bridge dir. Does not run a full LLM call.
 */
export async function checkHermes(): Promise<HermesDoctorResult> {
  const resolved = await resolveHermesExecutable();
  if (!resolved) {
    return {
      ok: false,
      code: "not_found",
      detail: "未找到 Hermes CLI，请安装并在偏好中填写绝对路径",
    };
  }

  if (resolved.includes("/")) {
    if (!(await pathExists(resolved))) {
      return {
        ok: false,
        code: "not_found",
        resolvedPath: resolved,
        detail: `路径不存在: ${resolved}`,
      };
    }
  }

  try {
    const paths = getBridgePaths();
    await ensureBridgeDirs(paths);
  } catch (e: any) {
    return {
      ok: false,
      code: "bridge_unwritable",
      resolvedPath: resolved,
      detail: e?.message || String(e),
    };
  }

  if (resolved.includes("/")) {
    try {
      await runCapture(resolved, ["--help"], 8000);
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (/timeout/i.test(msg)) {
        return {
          ok: false,
          code: "probe_failed",
          resolvedPath: resolved,
          detail: msg,
        };
      }
      Zotero.debug(`[杨梅] Hermes --help 探测: ${msg}`);
    }
  }

  return { ok: true, code: "ok", resolvedPath: resolved };
}

/** Map doctor / bridge failures to stable error codes for i18n. */
export function classifyBridgeError(err: unknown): {
  code: string;
  message: string;
} {
  const message = err instanceof Error ? err.message : String(err);
  if (/未找到|not found|路径不存在|ENOENT/i.test(message)) {
    return { code: "hermes-not-found", message };
  }
  if (/bridge|桥接|不可写|unwrit/i.test(message)) {
    return { code: "bridge-unwritable", message };
  }
  if (/长时间无响应|timeout|超时/i.test(message)) {
    return { code: "hermes-timeout", message };
  }
  if (/无效的 JSON|缺少有效 answer|无效的回复/i.test(message)) {
    return { code: "hermes-bad-reply", message };
  }
  if (/exit\s+\d+|无法连接/i.test(message)) {
    return { code: "hermes-exit", message };
  }
  if (/spawn|Subprocess|无法启动/i.test(message)) {
    return { code: "hermes-spawn", message };
  }
  return { code: "hermes-unknown", message };
}
