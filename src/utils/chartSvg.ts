import { createHtmlElement } from "./dom";
import { readEmbedSource } from "./embedSource";
import { queryElements } from "./queryElements";

export type ChartType = "bar" | "line" | "pie";

export interface ChartSpec {
  type: ChartType;
  title?: string;
  labels: string[];
  values: number[];
}

const CHART_COLORS = [
  "#4a90d9",
  "#52c41a",
  "#faad14",
  "#f5222d",
  "#722ed1",
  "#13c2c2",
  "#eb2f96",
  "#fa8c16",
];

export function parseChartSpec(raw: string): ChartSpec | null {
  try {
    const spec = JSON.parse(raw.trim()) as Partial<ChartSpec>;
    if (!spec.type || !["bar", "line", "pie"].includes(spec.type)) return null;
    if (!Array.isArray(spec.labels) || !Array.isArray(spec.values)) return null;
    if (spec.labels.length === 0 || spec.labels.length !== spec.values.length)
      return null;
    if (!spec.values.every((v) => typeof v === "number" && Number.isFinite(v)))
      return null;
    return {
      type: spec.type,
      title: typeof spec.title === "string" ? spec.title : undefined,
      labels: spec.labels.map(String),
      values: spec.values,
    };
  } catch {
    return null;
  }
}

function shouldUseHorizontalBar(spec: ChartSpec): boolean {
  if (spec.type !== "bar") return false;
  const maxLen = Math.max(...spec.labels.map((l) => l.length));
  return spec.labels.length >= 5 || maxLen > 6;
}

function chartWidth(labels: string[]): number {
  const maxLen = Math.max(...labels.map((l) => l.length), 1);
  const perLabel = maxLen > 6 ? 56 : 44;
  return Math.min(480, Math.max(260, labels.length * perLabel + 48));
}

function createSvgEl(
  doc: Document,
  tag: string,
  attrs: Record<string, string>,
): Element {
  const el = doc.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

function appendTitle(doc: Document, svg: Element, title: string, w: number) {
  const t = createSvgEl(doc, "text", {
    x: String(w / 2),
    y: "14",
    "text-anchor": "middle",
    "font-size": "11",
    fill: "#333",
    "font-weight": "600",
  });
  t.textContent = title;
  svg.appendChild(t);
}

function appendRotatedLabel(
  doc: Document,
  svg: Element,
  text: string,
  x: number,
  y: number,
) {
  const label = createSvgEl(doc, "text", {
    x: String(x),
    y: String(y),
    "text-anchor": "end",
    "font-size": "9",
    fill: "#666",
    transform: `rotate(-38, ${x}, ${y})`,
  });
  label.textContent = text.length > 10 ? `${text.slice(0, 9)}…` : text;
  svg.appendChild(label);
}

function renderHorizontalBarChart(doc: Document, spec: ChartSpec): HTMLElement {
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-chart ym-chart-hbar";
  const rowH = 26;
  const w = 300;
  const h = spec.labels.length * rowH + (spec.title ? 36 : 16);
  const pad = { l: 108, r: 12, t: spec.title ? 24 : 8, b: 8 };
  const innerW = w - pad.l - pad.r;
  const max = Math.max(...spec.values, 1);

  const svg = createSvgEl(doc, "svg", {
    viewBox: `0 0 ${w} ${h}`,
    width: "100%",
    height: String(h),
    role: "img",
  });
  if (spec.title) appendTitle(doc, svg, spec.title, w);

  spec.values.forEach((v, i) => {
    const y = pad.t + i * rowH + 4;
    const bw = (v / max) * innerW;
    const label = createSvgEl(doc, "text", {
      x: String(pad.l - 6),
      y: String(y + 12),
      "text-anchor": "end",
      "font-size": "9",
      fill: "#444",
    });
    label.textContent =
      spec.labels[i].length > 14
        ? `${spec.labels[i].slice(0, 13)}…`
        : spec.labels[i];
    svg.appendChild(label);

    const rect = createSvgEl(doc, "rect", {
      x: String(pad.l),
      y: String(y),
      width: String(Math.max(bw, 2)),
      height: "16",
      fill: CHART_COLORS[i % CHART_COLORS.length],
      rx: "2",
    });
    svg.appendChild(rect);
  });

  wrap.appendChild(svg);
  return wrap;
}

function renderBarChart(doc: Document, spec: ChartSpec): HTMLElement {
  if (shouldUseHorizontalBar(spec)) {
    return renderHorizontalBarChart(doc, spec);
  }

  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-chart";
  const w = chartWidth(spec.labels);
  const rotateLabels =
    spec.labels.length > 4 || spec.labels.some((l) => l.length > 5);
  const h = rotateLabels ? 190 : 160;
  const pad = {
    l: 28,
    r: 8,
    t: spec.title ? 24 : 8,
    b: rotateLabels ? 58 : 36,
  };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const max = Math.max(...spec.values, 1);

  const svg = createSvgEl(doc, "svg", {
    viewBox: `0 0 ${w} ${h}`,
    width: "100%",
    height: String(h),
    role: "img",
  });
  if (spec.title) appendTitle(doc, svg, spec.title, w);

  const barW = innerW / spec.labels.length;
  spec.values.forEach((v, i) => {
    const bh = (v / max) * innerH;
    const x = pad.l + i * barW + barW * 0.15;
    const y = pad.t + innerH - bh;
    const rect = createSvgEl(doc, "rect", {
      x: String(x),
      y: String(y),
      width: String(barW * 0.7),
      height: String(bh),
      fill: CHART_COLORS[i % CHART_COLORS.length],
      rx: "2",
    });
    svg.appendChild(rect);

    const cx = pad.l + i * barW + barW / 2;
    const cy = h - (rotateLabels ? 6 : 8);
    if (rotateLabels) {
      appendRotatedLabel(doc, svg, spec.labels[i], cx, cy);
    } else {
      const label = createSvgEl(doc, "text", {
        x: String(cx),
        y: String(cy),
        "text-anchor": "middle",
        "font-size": "9",
        fill: "#666",
      });
      label.textContent =
        spec.labels[i].length > 8
          ? `${spec.labels[i].slice(0, 7)}…`
          : spec.labels[i];
      svg.appendChild(label);
    }
  });

  wrap.appendChild(svg);
  return wrap;
}

function renderLineChart(doc: Document, spec: ChartSpec): HTMLElement {
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-chart";
  const w = chartWidth(spec.labels);
  const rotateLabels = spec.labels.length > 4;
  const h = rotateLabels ? 190 : 160;
  const pad = {
    l: 32,
    r: 8,
    t: spec.title ? 24 : 8,
    b: rotateLabels ? 58 : 36,
  };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const max = Math.max(...spec.values, 1);
  const min = Math.min(...spec.values, 0);
  const range = max - min || 1;

  const svg = createSvgEl(doc, "svg", {
    viewBox: `0 0 ${w} ${h}`,
    width: "100%",
    height: String(h),
    role: "img",
  });
  if (spec.title) appendTitle(doc, svg, spec.title, w);

  const points = spec.values.map((v, i) => {
    const x = pad.l + (i / Math.max(spec.values.length - 1, 1)) * innerW;
    const y = pad.t + innerH - ((v - min) / range) * innerH;
    return { x, y, label: spec.labels[i] };
  });

  if (points.length > 1) {
    const d = points
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
      .join(" ");
    const path = createSvgEl(doc, "path", {
      d,
      fill: "none",
      stroke: CHART_COLORS[0],
      "stroke-width": "2",
    });
    svg.appendChild(path);
  }

  points.forEach((p, i) => {
    const circle = createSvgEl(doc, "circle", {
      cx: String(p.x),
      cy: String(p.y),
      r: "3",
      fill: CHART_COLORS[i % CHART_COLORS.length],
    });
    svg.appendChild(circle);

    const cy = h - (rotateLabels ? 6 : 8);
    if (rotateLabels) {
      appendRotatedLabel(doc, svg, p.label, p.x, cy);
    } else {
      const label = createSvgEl(doc, "text", {
        x: String(p.x),
        y: String(cy),
        "text-anchor": "middle",
        "font-size": "9",
        fill: "#666",
      });
      label.textContent =
        p.label.length > 8 ? `${p.label.slice(0, 7)}…` : p.label;
      svg.appendChild(label);
    }
  });

  wrap.appendChild(svg);
  return wrap;
}

function renderPieChart(doc: Document, spec: ChartSpec): HTMLElement {
  const wrap = createHtmlElement(doc, "div");
  wrap.className = "ym-chart";
  const size = 160;
  const cx = size / 2;
  const cy = spec.title ? 88 : 80;
  const r = 52;
  const total = spec.values.reduce((a, b) => a + Math.abs(b), 0) || 1;

  const svg = createSvgEl(doc, "svg", {
    viewBox: `0 0 ${size} ${spec.title ? 170 : 160}`,
    width: "100%",
    height: String(spec.title ? 170 : 160),
    role: "img",
  });
  if (spec.title) appendTitle(doc, svg, spec.title, size);

  let angle = -Math.PI / 2;
  spec.values.forEach((v, i) => {
    const slice = (Math.abs(v) / total) * Math.PI * 2;
    const x1 = cx + r * Math.cos(angle);
    const y1 = cy + r * Math.sin(angle);
    angle += slice;
    const x2 = cx + r * Math.cos(angle);
    const y2 = cy + r * Math.sin(angle);
    const large = slice > Math.PI ? 1 : 0;
    const path = createSvgEl(doc, "path", {
      d: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2} Z`,
      fill: CHART_COLORS[i % CHART_COLORS.length],
    });
    svg.appendChild(path);

    const mid = angle - slice / 2;
    const pct = `${Math.round((Math.abs(v) / total) * 100)}%`;
    const tx = cx + r * 0.65 * Math.cos(mid);
    const ty = cy + r * 0.65 * Math.sin(mid);
    const text = createSvgEl(doc, "text", {
      x: String(tx),
      y: String(ty),
      "text-anchor": "middle",
      "font-size": "8",
      fill: "#fff",
    });
    text.textContent = pct;
    svg.appendChild(text);
  });

  wrap.appendChild(svg);

  const legend = createHtmlElement(doc, "div");
  legend.className = "ym-chart-legend";
  spec.labels.forEach((label, i) => {
    const item = createHtmlElement(doc, "span");
    item.className = "ym-chart-legend-item";
    const swatch = createHtmlElement(doc, "span");
    swatch.className = "ym-chart-swatch";
    swatch.style.background = CHART_COLORS[i % CHART_COLORS.length];
    item.appendChild(swatch);
    item.appendChild(doc.createTextNode(label));
    legend.appendChild(item);
  });
  wrap.appendChild(legend);
  return wrap;
}

export function renderChartElement(
  doc: Document,
  spec: ChartSpec,
): HTMLElement {
  switch (spec.type) {
    case "line":
      return renderLineChart(doc, spec);
    case "pie":
      return renderPieChart(doc, spec);
    default:
      return renderBarChart(doc, spec);
  }
}

export function renderChartFromJson(
  doc: Document,
  raw: string,
): HTMLElement | null {
  const spec = parseChartSpec(raw);
  if (!spec) return null;
  return renderChartElement(doc, spec);
}

export function hydrateChartBlocks(root: HTMLElement): void {
  const doc = root.ownerDocument!;
  const nodes = queryElements(
    root,
    ".ym-embed.ym-chart:not([data-hydrated]), .ym-chart[data-spec]:not([data-hydrated])",
  );
  for (const node of nodes) {
    const raw = readEmbedSource(node);
    const chart = renderChartFromJson(doc, raw);
    if (chart) {
      chart.setAttribute("data-hydrated", "1");
      node.replaceWith(chart);
    } else {
      node.classList.add("ym-chart-error");
      node.replaceChildren();
      const label = createHtmlElement(doc, "div");
      label.className = "ym-chart-pending";
      label.textContent = "图表数据无效";
      const pre = createHtmlElement(doc, "pre");
      pre.className = "ym-code";
      pre.textContent = raw;
      node.append(label);
      node.append(pre);
      node.setAttribute("data-hydrated", "1");
    }
  }
}
