import { Canvas, IText } from "fabric";
import type { PageViewport } from "pdfjs-dist";
import { pdfTextItemToPdfBounds } from "./pdfTextGeometry";
import { getFontDescent } from "./fontMetricsCache";
import type { TextItem, PdfTextContent } from "../types/pdfItems";

/** PDF.js text layer item (excludes TextMarkedContent entries). */
export function isTextItem(item: unknown): item is TextItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item &&
    typeof (item as TextItem).str === "string" &&
    "transform" in item &&
    Array.isArray((item as TextItem).transform)
  );
}

export type ResolvedFont = {
  family: string;
  weight: string | number;
  style: string;
};

export function pdfTextItemToItextOptions(
  item: TextItem,
  viewport: PageViewport,
  styles: PdfTextContent["styles"],
  resolvedFont?: ResolvedFont,
): ConstructorParameters<typeof IText>[1] {
  const m = item.transform as number[];
  const e = m[4]!;
  const f = m[5]!;

  const pBase = viewport.convertToViewportPoint(e, f) as [number, number];
  const pVert = viewport.convertToViewportPoint(e + m[2]!, f + m[3]!) as [
    number,
    number,
  ];
  const fontSizePx = Math.max(
    4,
    Math.hypot(pVert[0] - pBase[0], pVert[1] - pBase[1]),
  );

  const angleDeg = (Math.atan2(m[1]!, m[0]!) * 180) / Math.PI;

  const style = styles[item.fontName];
  const fontFamily = resolvedFont?.family ?? style?.fontFamily ?? "sans-serif";
  const fontWeight = resolvedFont?.weight ?? "normal";
  const rawStyle = resolvedFont?.style ?? "normal";
  const fontStyle: "italic" | "normal" | "oblique" =
    rawStyle === "italic" || rawStyle === "oblique" ? rawStyle : "normal";

  // Fabric's `originY: "bottom"` places the bbox bottom (visual descender bottom)
  // at `top`. PDF baseline = pBase[1]; descenders extend below by `descent` px.
  // So bbox bottom = baseline + descent.
  const descentPx = getFontDescent(
    fontFamily,
    fontWeight,
    fontStyle,
    fontSizePx,
  );

  return {
    left: pBase[0],
    top: pBase[1] + descentPx,
    originX: "left",
    originY: "bottom",
    fontSize: fontSizePx,
    angle: angleDeg,
    fontFamily,
    fontWeight,
    fontStyle,
    fill: "#111827",
    strokeWidth: 0,
    backgroundColor: "transparent",
    editable: true,
    selectable: true,
    evented: true,
    objectCaching: false,
  };
}

export function pdfTextRunId(
  pageIndex1Based: number,
  runIndex: number,
): string {
  return `p${pageIndex1Based}-t${runIndex}`;
}

/** Adds one Fabric IText per PDF text run (mask layer hides raster duplicate). */
export function addPdfTextItemsToCanvas(
  fabricCanvas: Canvas,
  textContent: PdfTextContent,
  viewport: PageViewport,
  pageIndex1Based: number,
): void {
  let runIndex = 0;
  for (const item of textContent.items) {
    if (!isTextItem(item)) continue;
    if (!item.str.trim()) continue;

    const opts = pdfTextItemToItextOptions(item, viewport, textContent.styles);
    const originalPdfBounds = pdfTextItemToPdfBounds(item);
    const runId = pdfTextRunId(pageIndex1Based, runIndex);
    runIndex += 1;

    const text = new IText(item.str, {
      ...opts,
      data: {
        pdfTextSource: true as const,
        runId,
        originalPdfBounds,
      },
    });

    fabricCanvas.add(text);
  }
  fabricCanvas.requestRenderAll();
}
