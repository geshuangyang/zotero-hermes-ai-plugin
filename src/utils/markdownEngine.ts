/**
 * markdown-it 渲染引擎 — DOM 安全输出（markdown-it-v toNative）
 */

import MarkdownIt from "markdown-it";
import type { PluginSimple } from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";
import markdownItV from "markdown-it-v";
import hljs from "highlight.js/lib/core";
import python from "highlight.js/lib/languages/python";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import bash from "highlight.js/lib/languages/bash";
import { isSafeUrl } from "./html";
import { createHtmlElement } from "./dom";

hljs.registerLanguage("python", python);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("js", javascript);
hljs.registerLanguage("json", json);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("sh", bash);

export interface RenderMarkdownOptions {
  mode?: "stream" | "final";
}

interface RenderEnv {
  ymMode?: "stream" | "final";
}

type VRenderer = {
  sDom: {
    openTag: (
      tag: string,
      attrs?: Record<string, string>,
    ) => void;
    closeTag: () => void;
    appendText: (text: string) => void;
  };
  renderToken: (
    tokens: Token[],
    idx: number,
    options: import("markdown-it").Options,
    env: unknown,
  ) => string;
};

function highlightCode(code: string, lang: string): string {
  const name = lang.toLowerCase();
  if (name && hljs.getLanguage(name)) {
    try {
      return hljs.highlight(code, { language: name, ignoreIllegals: true })
        .value;
    } catch {
      /* fall through */
    }
  }
  try {
    return hljs.highlightAuto(code).value;
  } catch {
    return code;
  }
}

const yangmeiMathPlugin: PluginSimple = (md) => {
  md.inline.ruler.before("escape", "ym_math_inline", (state, silent) => {
    const start = state.pos;
    if (state.src.charCodeAt(start) !== 0x24) return false;
    if (state.src.charCodeAt(start + 1) === 0x24) return false;

    let end = start + 1;
    while (end < state.src.length) {
      if (
        state.src.charCodeAt(end) === 0x24 &&
        state.src.charCodeAt(end - 1) !== 0x5c
      ) {
        break;
      }
      end++;
    }
    if (end >= state.src.length) return false;

    const content = state.src.slice(start + 1, end);
    if (!content.trim()) return false;

    if (!silent) {
      const token = state.push("ym_math_inline", "math", 0);
      token.content = content;
    }
    state.pos = end + 1;
    return true;
  });

  md.block.ruler.before(
    "fence",
    "ym_math_block",
    (state, startLine, _endLine, silent) => {
      const pos = state.bMarks[startLine] + state.tShift[startLine];
      const max = state.eMarks[startLine];
      const line = state.src.slice(pos, max).trim();
      if (!line.startsWith("$$") || !line.endsWith("$$") || line.length < 4) {
        return false;
      }
      if (silent) return true;

      const content = line.slice(2, -2).trim();
      const token = state.push("ym_math_block", "math", 0);
      token.content = content;
      token.map = [startLine, startLine + 1];
      state.line = startLine + 1;
      return true;
    },
  );

  md.renderer.rules.ym_math_inline = (tokens, idx, _o, _e, slf) => {
    const v = slf as unknown as VRenderer;
    const content = tokens[idx].content;
    v.sDom.openTag("span", {
      class: "ym-math ym-math-inline ym-math-pending",
      "data-source": content,
      "data-display": "false",
    });
    v.sDom.appendText("…");
    v.sDom.closeTag();
    return "" as string;
  };

  md.renderer.rules.ym_math_block = (tokens, idx, _o, _e, slf) => {
    const v = slf as unknown as VRenderer;
    const content = tokens[idx].content;
    v.sDom.openTag("div", {
      class: "ym-math ym-math-block ym-math-pending",
      "data-source": content,
      "data-display": "true",
    });
    v.sDom.appendText("…");
    v.sDom.closeTag();
    v.sDom.appendText("\n");
    return "" as string;
  };
};

function installClassRules(md: MarkdownIt): void {
  md.renderer.rules.heading_open = (tokens, idx, _o, _e, slf) => {
    const v = slf as unknown as VRenderer;
    const tag = tokens[idx].tag;
    v.sDom.openTag(tag, { class: `ym-${tag}` });
    return "";
  };

  const openWithClass = (rule: string, className: string) => {
    md.renderer.rules[rule] = (tokens, idx, _o, _e, slf) => {
      const v = slf as unknown as VRenderer;
      v.sDom.openTag(tokens[idx].tag, { class: className });
      return "";
    };
  };

  openWithClass("bullet_list_open", "ym-ul");
  openWithClass("ordered_list_open", "ym-ol");
  openWithClass("list_item_open", "ym-li");
  openWithClass("blockquote_open", "ym-blockquote");
  openWithClass("table_open", "ym-table");

  md.renderer.rules.hr = (_tokens, _idx, _o, _e, slf) => {
    const v = slf as unknown as VRenderer;
    v.sDom.openTag("hr", { class: "ym-hr" });
    v.sDom.closeTag();
    v.sDom.appendText("\n");
    return "";
  };
}

function renderEmbedFence(
  v: VRenderer,
  embedClass: string,
  content: string,
  ymMode: "stream" | "final",
  streamLabel: string,
): void {
  if (ymMode === "final") {
    v.sDom.openTag("div", { class: `ym-embed ${embedClass}` });
    v.sDom.openTag("template", { class: "ym-embed-src" });
    v.sDom.appendText(content);
    v.sDom.closeTag();
    v.sDom.openTag("div", { class: "ym-embed-pending" });
    v.sDom.appendText("…");
    v.sDom.closeTag();
    v.sDom.closeTag();
  } else {
    v.sDom.openTag("div", {
      class: `ym-embed ${embedClass} ym-embed-pending`,
    });
    v.sDom.appendText(streamLabel);
    v.sDom.closeTag();
  }
  v.sDom.appendText("\n");
}

function installFenceRule(md: MarkdownIt): void {
  const defaultFence = md.renderer.rules.fence!;

  md.renderer.rules.fence = (tokens, idx, options, env, slf) => {
    const v = slf as unknown as VRenderer;
    const token = tokens[idx];
    const info = token.info ? token.info.trim() : "";
    const lang = info.split(/\s+/g)[0].toLowerCase();
    const ymMode = (env as RenderEnv).ymMode ?? "final";

    if (lang === "mermaid") {
      renderEmbedFence(v, "ym-mermaid", token.content, ymMode, "流程图生成中…");
      return "";
    }

    if (lang === "chart") {
      renderEmbedFence(v, "ym-chart", token.content, ymMode, "图表生成中…");
      return "";
    }

    if (lang === "svg") {
      renderEmbedFence(v, "ym-svg", token.content, ymMode, "图形生成中…");
      return "";
    }

    return defaultFence(tokens, idx, options, env, slf);
  };
}

let mdInstance: MarkdownIt | null = null;

function createEngine(): MarkdownIt {
  const md = MarkdownIt({
    html: false,
    linkify: true,
    breaks: true,
    highlight: (str, lang) => highlightCode(str, lang),
  });

  md.validateLink = (url) => isSafeUrl(url);
  md.use(markdownItV);
  md.use(yangmeiMathPlugin);
  installFenceRule(md);
  installClassRules(md);
  return md;
}

function getEngine(): MarkdownIt {
  if (!mdInstance) mdInstance = createEngine();
  return mdInstance;
}

function applyYmClasses(container: ParentNode): void {
  const root = container as HTMLElement;
  root.querySelectorAll("h1").forEach((el) => el.classList.add("ym-h1"));
  root.querySelectorAll("h2").forEach((el) => el.classList.add("ym-h2"));
  root.querySelectorAll("h3").forEach((el) => el.classList.add("ym-h3"));
  root.querySelectorAll("h4").forEach((el) => el.classList.add("ym-h4"));
  root.querySelectorAll("pre").forEach((pre) => {
    if (!pre.classList.contains("ym-code") && !pre.closest(".ym-embed")) {
      pre.classList.add("ym-code");
      const code = pre.querySelector("code");
      const langClass = code?.className
        .split(" ")
        .find((c) => c.startsWith("language-"));
      if (langClass) {
        pre.setAttribute("data-lang", langClass.replace("language-", ""));
      }
    }
  });
  root.querySelectorAll("code").forEach((code) => {
    if (!code.closest("pre")) code.classList.add("ym-ic");
    else if (!code.classList.contains("hljs")) code.classList.add("hljs");
  });
  root.querySelectorAll("a").forEach((a) => a.classList.add("ym-link"));
}

function sdomToFragment(
  doc: Document,
  sdom: { toNative: (d: Document) => Node[] },
): DocumentFragment {
  const frag = doc.createDocumentFragment();
  const wrapper = createHtmlElement(doc, "div");
  wrapper.className = "ym-md";
  for (const node of sdom.toNative(doc)) {
    wrapper.appendChild(node);
  }
  applyYmClasses(wrapper);
  while (wrapper.firstChild) {
    frag.appendChild(wrapper.firstChild);
  }
  return frag;
}

export function renderMarkdownToFragment(
  doc: Document,
  text: string,
  options: RenderMarkdownOptions = {},
): DocumentFragment {
  if (!text.trim()) {
    return doc.createDocumentFragment();
  }
  const md = getEngine();
  const env: RenderEnv = { ymMode: options.mode ?? "final" };
  const sdom = md.render(text, env) as unknown as {
    toNative: (d: Document) => Node[];
  };
  return sdomToFragment(doc, sdom);
}

export function renderInlineFragment(
  doc: Document,
  text: string,
): DocumentFragment {
  if (!text) return doc.createDocumentFragment();
  const md = getEngine();
  const sdom = md.renderInline(text) as unknown as {
    toNative: (d: Document) => Node[];
  };
  return sdomToFragment(doc, sdom);
}

export function appendInlineMarkdown(
  doc: Document,
  parent: HTMLElement,
  text: string,
): void {
  parent.appendChild(renderInlineFragment(doc, text));
}

export { escapeHtml } from "./html";
