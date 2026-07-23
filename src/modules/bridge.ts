// 杨梅 Zotero 插件 - Hermes 文件桥接模块

import type { BridgeQuery, BridgeReply, QueryCallbacks } from "./types";
import {
  ensureBridgeDirs,
  getBridgePaths,
  getQueryTimeout,
  getPollInterval,
  isFastReplyMode,
  parseBridgeReply,
  parseBridgeProgress,
  removeBridgeFile,
  uuidv4,
} from "./config";
import { joinPath } from "../utils/path";
import { slimBridgeQuery } from "./querySlim";
import {
  cancelActiveHermes,
  setActiveHermesProcess,
  spawnHermes,
} from "./hermesProcess";
import { resolveHermesExecutable } from "./hermesDoctor";

export { parseBridgeReply, parseBridgeProgress, uuidv4, getBridgePaths } from "./config";
export { cancelActiveHermes } from "./hermesProcess";

/** Brief wait for reply after Hermes exits with an error */
const FAILED_EXIT_GRACE_MS = 5000;

function buildHermesPrompt(opts: {
  queryPath: string;
  replyPath: string;
  progressPath: string;
  fastMode: boolean;
}): string {
  const memoryInstr = opts.fastMode
    ? "不要调用 memory 工具，不要保存知识到 memory，仅快速回答。"
    : "如果用户的 memory 中有相关知识（学习进度、研究方向），主动关联。回答后将关键概念存入 memory（使用 memory 工具）。";

  const progressInstr = opts.fastMode
    ? `处理过程中可更新 ${opts.progressPath}，JSON: {"status":"...", "thinking":"...", "partial_answer":"...", "updated_at":"ISO8601"}。`
    : [
        `处理过程中持续覆写 ${opts.progressPath}，JSON 格式: {"status":"...", "thinking":"...", "partial_answer":"...", "updated_at":"ISO8601"}。`,
        "开始处理时 status 写「正在阅读论文…」，检索 memory 后更新 thinking，生成过程中持续更新 partial_answer。",
      ].join(" ");

  return [
    "你正在处理来自 Zotero 阅读器的查询。",
    `读取 ${opts.queryPath}，根据论文上下文和用户问题，用中文给出准确、有深度的回答。`,
    memoryInstr,
    progressInstr,
    "回答使用 Markdown 格式（标题、列表、表格、加粗、行内代码）。公式用 LaTeX：行内 $...$，块级 $$...$$。",
    "流程/架构/文本图用 ```svg 输出完整 <svg xmlns=\"http://www.w3.org/2000/svg\">...</svg>；数据图用 ```chart（JSON: {\"type\":\"bar|line|pie\",\"title\":\"...\",\"labels\":[],\"values\":[]}）。```mermaid 仅兼容旧回答，新内容请用 svg。代码块请标注语言如 ```python。",
    "生成过程中持续用 Markdown 更新 partial_answer，便于阅读器实时展示。",
    `硬性要求：完成后必须将最终回答写入文件 ${opts.replyPath}（覆盖写入），`,
    'JSON 格式且至少包含非空字符串字段 answer: {"answer": "...", "knowledge_saved": [...], "related_memories": [...]}。',
    "不要只把答案打印到终端；Zotero 插件只读取上述 reply 文件。",
  ].join(" ");
}

async function readFileIfExists(path: string): Promise<string | null> {
  try {
    if (!(await IOUtils.exists(path))) return null;
    const content = await Zotero.File.getContentsAsync(path);
    return content ? (content as string) : null;
  } catch {
    return null;
  }
}

async function cleanupBridgeFiles(paths: string[]): Promise<void> {
  for (const p of paths) {
    await removeBridgeFile(p);
  }
}

/** Send query with progress callbacks and concurrent polling */
export async function sendQueryWithProgress(
  query: Omit<BridgeQuery, "id" | "timestamp">,
  callbacks?: QueryCallbacks,
): Promise<BridgeReply> {
  await cancelActiveHermes();

  const paths = getBridgePaths();
  const hermesPath = await resolveHermesExecutable();
  if (!hermesPath) {
    throw new Error(
      "未找到 Hermes CLI。请安装 Hermes，并在偏好设置中填写绝对路径（macOS 上 GUI 启动的 Zotero 常找不到 PATH 中的 hermes）。",
    );
  }
  const idleTimeout = getQueryTimeout();
  const pollInterval = getPollInterval();
  const fastMode = isFastReplyMode();

  try {
    await ensureBridgeDirs(paths);
  } catch (e: any) {
    throw new Error(`桥接目录不可写: ${e?.message || e}`);
  }

  const id = uuidv4();
  const slimmed = slimBridgeQuery(query);
  const fullQuery: BridgeQuery = {
    ...slimmed,
    id,
    timestamp: new Date().toISOString(),
  };

  const queryPath = joinPath(paths.incomingDir, `${id}.json`);
  const replyPath = joinPath(paths.outgoingDir, `${id}.json`);
  const progressPath = joinPath(paths.outgoingDir, `${id}.progress.json`);
  const bridgeFiles = [queryPath, replyPath, progressPath];

  await Zotero.File.putContentsAsync(
    queryPath,
    JSON.stringify(fullQuery, null, 2),
  );

  const prompt = buildHermesPrompt({
    queryPath,
    replyPath,
    progressPath,
    fastMode,
  });
  const hermesArgs = ["-z", prompt, "--cli"];

  let exitCode = 0;
  let lastPartial = "";
  let lastStatus = "";
  let lastProgressRaw = "";
  let lastActivityAt = Date.now();

  const touchActivity = (): void => {
    lastActivityAt = Date.now();
  };

  const isIdleTimedOut = (): boolean =>
    Date.now() - lastActivityAt >= idleTimeout;

  const proc = await spawnHermes(hermesPath, hermesArgs);
  if (!proc) {
    throw new Error(`无法启动 Hermes 进程（路径: ${hermesPath}）`);
  }
  setActiveHermesProcess(proc);

  let processFailedAt = 0;
  let processSucceededAt = 0;

  const execTask = proc.wait.then((r) => {
    exitCode = r.exitCode;
    if (exitCode !== 0) processFailedAt = Date.now();
    else processSucceededAt = Date.now();
  });

  const tryFinishWithReply = async (): Promise<BridgeReply | null> => {
    const replyContent = await readFileIfExists(replyPath);
    if (!replyContent) return null;
    touchActivity();
    const reply = parseBridgeReply(replyContent);
    await cleanupBridgeFiles(bridgeFiles);
    setActiveHermesProcess(null);
    callbacks?.onComplete?.(reply);
    return reply;
  };

  try {
    while (true) {
      const progressContent = await readFileIfExists(progressPath);
      if (progressContent && progressContent !== lastProgressRaw) {
        lastProgressRaw = progressContent;
        touchActivity();
        try {
          const progress = parseBridgeProgress(progressContent);
          if (progress.status !== lastStatus) {
            lastStatus = progress.status;
            callbacks?.onProgress?.(progress);
          } else if (progress.thinking) {
            callbacks?.onProgress?.(progress);
          }
          if (
            progress.partial_answer &&
            progress.partial_answer !== lastPartial
          ) {
            lastPartial = progress.partial_answer;
            callbacks?.onPartialAnswer?.(lastPartial);
          }
        } catch {
          // progress file may be mid-write
        }
      }

      const reply = await tryFinishWithReply();
      if (reply) return reply;

      if (processSucceededAt > 0) {
        touchActivity();
        processSucceededAt = 0;
      }

      if (
        processFailedAt > 0 &&
        Date.now() - processFailedAt > FAILED_EXIT_GRACE_MS
      ) {
        throw new Error(`无法连接到杨梅 (exit ${exitCode})`);
      }

      if (isIdleTimedOut()) {
        const lateReply = await tryFinishWithReply();
        if (lateReply) return lateReply;

        await cancelActiveHermes();
        await cleanupBridgeFiles([queryPath, progressPath]);
        const timeoutSec = Math.round(idleTimeout / 1000);
        throw new Error(
          `杨梅长时间无响应（${timeoutSec} 秒无进度更新），可在设置中调大「无响应超时」后重试`,
        );
      }

      await Promise.race([
        Zotero.Promise.delay(pollInterval),
        execTask.catch(() => {}),
      ]);
    }
  } catch (e: any) {
    callbacks?.onError?.(e.message);
    throw e;
  } finally {
    setActiveHermesProcess(null);
    execTask.catch(() => {});
  }
}

/** Backward-compatible wrapper */
export async function sendQuery(
  query: Omit<BridgeQuery, "id" | "timestamp">,
): Promise<BridgeReply> {
  return sendQueryWithProgress(query);
}
