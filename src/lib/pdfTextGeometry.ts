import type { PageViewport } from "pdfjs-dist";
import type { TextItem as PdfTextItem } from "../types/pdfItems";
import type { PdfNativeTextOriginalBounds } from "../types/pdfNativeText";
import {
  getFontAscent,
  getFontDescent,
  measureGlyphRunWidth,
} from "./fontMetricsCache";
export type { PdfNativeTextOriginalBounds };

const PDF_BOUNDS_PAD = 0.75;

export function pdfTextItemToPdfBounds(
  item: PdfTextItem,
): PdfNativeTextOriginalBounds {
  const m = item.transform as number[];
  const a = m[0]!;
  const b = m[1]!;
  const c = m[2]!;
  const d = m[3]!;
  const e = m[4]!;
  const f = m[5]!;
  const w = item.width;
  const h = item.height;
  const corners: [number, number][] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [tx, ty] of corners) {
    const x = a * tx + c * ty + e;
    const y = b * tx + d * ty + f;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Tight glyph-bbox bounds in PDF user space, computed from browser font metrics
 * (ascent/descent/measured width) instead of PDF.js's unreliable item.height
 * (which often returns line-box height or 0). Used by the live mask layer so
 * the white-out covers exactly the rendered glyphs and nothing more.
 */
export function pdfTextItemToTightPdfBounds(
  item: PdfTextItem,
  viewport: PageViewport,
  fontFamily: string,
  fontWeight: string | number,
  fontStyle: string,
): PdfNativeTextOriginalBounds {
  const m = item.transform as number[];
  const a = m[0]!;
  const b = m[1]!;
  const c = m[2]!;
  const d = m[3]!;
  const e = m[4]!;
  const f = m[5]!;

  const pBase = viewport.convertToViewportPoint(e, f) as [number, number];
  const pVert = viewport.convertToViewportPoint(e + c, f + d) as [
    number,
    number,
  ];
  const fontSizePx = Math.max(
    4,
    Math.hypot(pVert[0] - pBase[0], pVert[1] - pBase[1]),
  );

  const ascentEm =
    getFontAscent(fontFamily, fontWeight, fontStyle, fontSizePx) / fontSizePx;
  const descentEm =
    getFontDescent(fontFamily, fontWeight, fontStyle, fontSizePx) / fontSizePx;
  const measuredWidthEm =
    measureGlyphRunWidth(
      fontFamily,
      fontWeight,
      fontStyle,
      fontSizePx,
      item.str,
    ) / fontSizePx;

  const horizScale = Math.hypot(a, b) || 1;
  const itemWidthEm = item.width / horizScale;
  const widthEm = Math.max(measuredWidthEm, itemWidthEm);

  const corners: [number, number][] = [
    [0, -descentEm],
    [widthEm, -descentEm],
    [widthEm, ascentEm],
    [0, ascentEm],
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [tx, ty] of corners) {
    const x = a * tx + c * ty + e;
    const y = b * tx + d * ty + f;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

export function padPdfBounds(
  b: PdfNativeTextOriginalBounds,
  pad = PDF_BOUNDS_PAD,
): PdfNativeTextOriginalBounds {
  return {
    minX: b.minX - pad,
    minY: b.minY - pad,
    maxX: b.maxX + pad,
    maxY: b.maxY + pad,
  };
}

/** Viewport pixel rect (top-left origin) covering PDF bounds on the page. */
export function pdfBoundsToViewportRect(
  bounds: PdfNativeTextOriginalBounds,
  viewport: PageViewport,
): { left: number; top: number; width: number; height: number } {
  const pts = [
    viewport.convertToViewportPoint(bounds.minX, bounds.minY) as [
      number,
      number,
    ],
    viewport.convertToViewportPoint(bounds.maxX, bounds.minY) as [
      number,
      number,
    ],
    viewport.convertToViewportPoint(bounds.maxX, bounds.maxY) as [
      number,
      number,
    ],
    viewport.convertToViewportPoint(bounds.minX, bounds.maxY) as [
      number,
      number,
    ],
  ];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}
