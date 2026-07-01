import type { Annotation, BridgeQuery, PaperContext } from "./types";

const MAX_ANNOTATIONS = 20;
const MAX_ANNOT_TEXT = 500;
const MAX_ABSTRACT = 1500;

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "...";
}

function slimAnnotation(a: Annotation): Annotation {
  return {
    ...a,
    text: truncate(a.text || "", MAX_ANNOT_TEXT),
    comment: a.comment ? truncate(a.comment, MAX_ANNOT_TEXT) : a.comment,
  };
}

function slimPaper(paper: PaperContext): PaperContext {
  return {
    ...paper,
    abstract: truncate(paper.abstract || "", MAX_ABSTRACT),
  };
}

/** Trim query payload before sending to Hermes */
export function slimBridgeQuery(
  query: Omit<BridgeQuery, "id" | "timestamp">,
): Omit<BridgeQuery, "id" | "timestamp"> {
  return {
    ...query,
    paper: slimPaper(query.paper),
    annotations: query.annotations
      ? query.annotations.slice(0, MAX_ANNOTATIONS).map(slimAnnotation)
      : undefined,
    history: query.history?.slice(-10),
  };
}
