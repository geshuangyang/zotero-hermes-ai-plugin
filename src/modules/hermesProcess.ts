/** Hermes subprocess management via Mozilla Subprocess API */

export interface HermesProcessHandle {
  pid: number;
  wait: Promise<{ exitCode: number }>;
  kill: () => Promise<void>;
}

let subprocessModule: any = null;
let activeProcess: HermesProcessHandle | null = null;

function getSubprocess(): any {
  if (subprocessModule !== null) return subprocessModule;
  try {
    subprocessModule = ChromeUtils.importESModule(
      "resource://gre/modules/Subprocess.sys.mjs",
    ).Subprocess;
  } catch {
    subprocessModule = false;
  }
  return subprocessModule || null;
}

/** Spawn hermes CLI in background; returns null if Subprocess unavailable */
export async function spawnHermes(
  hermesPath: string,
  args: string[],
): Promise<HermesProcessHandle | null> {
  const Subprocess = getSubprocess();
  if (!Subprocess) return null;

  try {
    const command = hermesPath.includes("/")
      ? hermesPath
      : "/bin/sh";
    const arguments_ = hermesPath.includes("/")
      ? args
      : ["-c", [hermesPath, ...args].map(shellQuote).join(" ")];

    const proc = await Subprocess.call({
      command,
      arguments: arguments_,
      stderr: "pipe",
      stdout: "pipe",
      environmentAppend: true,
    });

    return {
      pid: proc.pid,
      wait: proc.wait().then((r: { exitCode?: number | null }) => ({
        exitCode: r?.exitCode ?? 0,
      })),
      kill: async () => {
        try {
          await proc.kill();
        } catch {
          // ignore
        }
      },
    };
  } catch (e: any) {
    Zotero.debug(`[杨梅] Subprocess spawn 失败: ${e?.message || e}`);
    return null;
  }
}

function shellQuote(s: string): string {
  return `'${s.replace(/'/g, "'\\''")}'`;
}

export function setActiveHermesProcess(proc: HermesProcessHandle | null): void {
  activeProcess = proc;
}

export async function cancelActiveHermes(): Promise<void> {
  if (!activeProcess) return;
  try {
    await activeProcess.kill();
  } catch {
    // ignore
  }
  activeProcess = null;
}
