import { OPS } from "pdfjs-dist";
import type { PDFOperatorList } from "../types/pdfItems";

const DEFAULT_TEXT_COLOR = "#111827";

/**
 * A `showText` operand is an array of glyph objects (each exposing a `.unicode`
 * character) interleaved with bare numbers that encode kerning adjustments. We
 * never get a plain string here, so the text has to be reconstructed from the
 * glyphs' unicode values. Bare numbers carry no character and are skipped.
 *
 * `showSpacedText` is rewritten to `showText` by the worker before it reaches
 * the main thread, but legacy/string-shaped operands are handled defensively.
 */
type Glyph = { unicode?: unknown };

function decodeGlyphRun(arg: unknown): string {
  if (typeof arg === "string") return arg;
  if (!Array.isArray(arg)) return "";

  let out = "";
  for (const g of arg) {
    if (g == null || typeof g === "number") continue;
    if (typeof g === "string") {
      out += g;
      continue;
    }
    if (typeof g === "object" && "unicode" in g) {
      const u = (g as Glyph).unicode;
      if (typeof u === "string") out += u;
    }
  }
  return out;
}

function clampByte(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(255, Math.round(n)));
}

/**
 * Recovers the fill color a given text run was painted with by walking the
 * page's operator list. `getTextContent()` does not expose color, so we track
 * the current fill color through the rendering instructions (honoring the
 * graphics-state save/restore stack) and map every painted character to the
 * color active at the moment it was drawn. The clicked run's color is then the
 * color of the character where its string first appears.
 *
 * Returns a CSS color string, or {@link DEFAULT_TEXT_COLOR} when the run cannot
 * be located (e.g. unusual encodings) — callers may then reconcile against
 * pixel-sampled colors as a fallback.
 */
export function extractColorForText(
  operatorList: PDFOperatorList,
  textStr: string,
): string {
  let currentColor = DEFAULT_TEXT_COLOR;
  const colorStack: string[] = [];

  // Painted text accumulated in render order, with each character's fill color
  // tracked in a parallel array so a matched substring maps back to its color.
  let painted = "";
  const colorAtChar: string[] = [];

  const appendRun = (run: string) => {
    if (!run) return;
    painted += run;
    for (let c = 0; c < run.length; c++) colorAtChar.push(currentColor);
  };

  for (let i = 0; i < operatorList.fnArray.length; i++) {
    const fn = operatorList.fnArray[i];
    const args = operatorList.argsArray[i];

    switch (fn) {
      case OPS.save:
        colorStack.push(currentColor);
        break;
      case OPS.restore:
        if (colorStack.length > 0) currentColor = colorStack.pop()!;
        break;
      case OPS.setFillRGBColor:
        currentColor = `rgb(${clampByte(args[0] as number)}, ${clampByte(
          args[1] as number,
        )}, ${clampByte(args[2] as number)})`;
        break;
      case OPS.setFillGray: {
        const g = clampByte((args[0] as number) * 255);
        currentColor = `rgb(${g}, ${g}, ${g})`;
        break;
      }
      case OPS.setFillCMYKColor: {
        const c = args[0] as number,
          m = args[1] as number,
          y = args[2] as number,
          k = args[3] as number;
        const r = clampByte(255 * (1 - c) * (1 - k));
        const g = clampByte(255 * (1 - m) * (1 - k));
        const b = clampByte(255 * (1 - y) * (1 - k));
        currentColor = `rgb(${r}, ${g}, ${b})`;
        break;
      }
      case OPS.showText:
      case OPS.showSpacedText:
        appendRun(decodeGlyphRun(args[0]));
        break;
      default:
        break;
    }
  }

  // 1) Exact match, then a whitespace-trimmed match — covers the common case
  //    where a text item maps onto a contiguous slice of painted glyphs.
  let idx = painted.indexOf(textStr);
  if (idx === -1) {
    const trimmed = textStr.trim();
    if (trimmed) idx = painted.indexOf(trimmed);
  }
  if (idx >= 0) return colorAtChar[idx] ?? DEFAULT_TEXT_COLOR;

  // 2) Whitespace-insensitive fallback. `getTextContent` may normalize spacing
  //    differently from the raw glyph stream, so compare ignoring whitespace
  //    while keeping a map back to each character's color.
  const compactColorIdx: number[] = [];
  let compact = "";
  for (let c = 0; c < painted.length; c++) {
    const ch = painted[c]!;
    if (!/\s/.test(ch)) {
      compact += ch;
      compactColorIdx.push(c);
    }
  }
  const targetCompact = textStr.replace(/\s+/g, "");
  if (targetCompact) {
    const ci = compact.indexOf(targetCompact);
    if (ci >= 0) {
      const charIdx = compactColorIdx[ci];
      if (charIdx !== undefined) return colorAtChar[charIdx] ?? DEFAULT_TEXT_COLOR;
    }
  }

  return DEFAULT_TEXT_COLOR;
}
