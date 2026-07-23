/**
 * Markdown renderer for Zotero note bodies. Unlike the chat panel engine
 * (markdownEngine.ts, DOM output via markdown-it-v), this renders plain HTML
 * strings limited to tags the Zotero note editor supports: no syntax
 * highlighting spans, and math ($...$) stays as source text.
 */

import MarkdownIt from "markdown-it";
import { isSafeUrl } from "./html";

export interface NoteMarkdownOptions {
  /** Pre-rendered HTML per trimmed ```svg fence body (e.g. attachment imgs). */
  svgImages?: Map<string, string>;
}

interface NoteRenderEnv {
  ymSvgImages?: Map<string, string>;
}

/**
 * ```svg fences become inline images: prefer a caller-supplied rendering
 * (Zotero PNG attachment img), else a data-URI img (scripts never execute in
 * SVG loaded through <img>, so this stays inert).
 */
function installSvgFenceRule(md: MarkdownIt): void {
  const defaultFence = md.renderer.rules.fence!;

  md.renderer.rules.fence = (tokens, idx, options, env, slf) => {
    const token = tokens[idx];
    const lang = (token.info ? token.info.trim() : "")
      .split(/\s+/g)[0]
      .toLowerCase();
    if (lang === "svg" && /^\s*<svg[\s>]/i.test(token.content)) {
      const key = token.content.trim();
      const mapped = (env as NoteRenderEnv).ymSvgImages?.get(key);
      if (mapped) return mapped;
      const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(key)}`;
      return `<img class="ym-svg-img" alt="SVG" src="${uri}"/>`;
    }
    return defaultFence(tokens, idx, options, env, slf);
  };
}

let instance: MarkdownIt | null = null;

function getEngine(): MarkdownIt {
  if (!instance) {
    const md = MarkdownIt({ html: false, linkify: true, breaks: true });
    md.validateLink = (url) => isSafeUrl(url);
    installSvgFenceRule(md);
    instance = md;
  }
  return instance;
}

/** Render markdown to an HTML string suitable for a Zotero note body. */
export function renderNoteMarkdown(
  text: string,
  options?: NoteMarkdownOptions,
): string {
  const env: NoteRenderEnv = { ymSvgImages: options?.svgImages };
  return getEngine().render(text, env);
}
