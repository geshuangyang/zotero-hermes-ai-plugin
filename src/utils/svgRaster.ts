/**
 * Rasterize SVG source to a PNG blob using a chrome window's canvas.
 * Zotero notes only support PNG/JPEG embedded images, so SVG diagrams
 * must be converted before being stored in a note.
 */

export interface RasterizedSvg {
  blob: Blob;
  width: number;
  height: number;
}

function parseDimensions(svgSource: string): { w: number; h: number } {
  const open = /<svg[^>]*>/i.exec(svgSource)?.[0] ?? "";
  const wm = /\bwidth\s*=\s*"([\d.]+)(?:px)?"/i.exec(open);
  const hm = /\bheight\s*=\s*"([\d.]+)(?:px)?"/i.exec(open);
  if (wm && hm) return { w: Number(wm[1]), h: Number(hm[1]) };

  const vb = /viewBox\s*=\s*"([\d.\s,+-]+)"/i.exec(open);
  if (vb) {
    const parts = vb[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { w: parts[2], h: parts[3] };
    }
  }
  return { w: 600, h: 400 };
}

export async function rasterizeSvgToPng(
  win: Window,
  svgSource: string,
): Promise<RasterizedSvg | null> {
  try {
    const { w, h } = parseDimensions(svgSource);

    // Firefox draws sizeless SVGs blank on canvas — force explicit size.
    let src = svgSource.trim();
    const open = /<svg[^>]*>/i.exec(src)?.[0] ?? "";
    if (!/\bwidth\s*=/i.test(open)) {
      src = src.replace(/<svg/i, `<svg width="${w}" height="${h}"`);
    }
    if (!/xmlns\s*=/.test(open)) {
      src = src.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
    const img = new (win as any).Image() as HTMLImageElement;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG image load failed"));
      img.src = url;
    });

    const scale = 2; // retina-friendly
    const canvas = win.document.createElement("canvas") as HTMLCanvasElement;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("canvas.toBlob failed"))),
        "image/png",
      );
    });

    return { blob, width: w, height: h };
  } catch (e: any) {
    Zotero.debug(`[杨梅] SVG 栅格化失败: ${e?.message || e}`);
    return null;
  }
}
