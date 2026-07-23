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

/** Drain a pipe so a verbose child cannot block on a full buffer. */
function drainPipe(pipe: { readString?: () => Promise<string> } | null | undefined) {
  if (!pipe?.readString) return;
  const loop = () => {
    pipe
      .readString!()
      .then((chunk) => {
        if (chunk) loop();
      })
      .catch(() => {});
  };
  loop();
}

/**
 * Spawn hermes CLI in background.
 * Prefer an absolute executable path (macOS GUI Zotero has a minimal PATH).
 * stdout/stderr are drained to avoid pipe deadlock.
 */
export async function spawnHermes(
  hermesPath: string,
  args: string[],
): Promise<HermesProcessHandle | null> {
  const Subprocess = getSubprocess();
  if (!Subprocess) return null;

  try {
    const useShell = !hermesPath.includes("/");
    const command = useShell ? "/bin/sh" : hermesPath;
    const arguments_ = useShell
      ? ["-c", [hermesPath, ...args].map(shellQuote).join(" ")]
      : args;

    const proc = await Subprocess.call({
      command,
      arguments: arguments_,
      stderr: "pipe",
      stdout: "pipe",
      environmentAppend: true,
    });

    drainPipe(proc.stdout);
    drainPipe(proc.stderr);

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
