type MetricKey = string;

const descentCache = new Map<MetricKey, number>();
const ascentCache = new Map<MetricKey, number>();
const widthCache = new Map<string, number>();
let measuringCtx: CanvasRenderingContext2D | null = null;

function getMeasuringCtx(): CanvasRenderingContext2D | null {
  if (measuringCtx) return measuringCtx;
  const c =
    typeof document !== "undefined" ? document.createElement("canvas") : null;
  if (!c) return null;
  measuringCtx = c.getContext("2d");
  return measuringCtx;
}

function quantSize(sizePx: number): number {
  return Math.round(sizePx * 4) / 4;
}

function buildKey(
  family: string,
  weight: string | number,
  style: string,
  sizePx: number,
): MetricKey {
  return `${family}|${weight}|${style}|${quantSize(sizePx)}`;
}

/**
 * Returns the font's typographic descent in CSS pixels for the given font
 * (the distance from the alphabetic baseline down to the visible bbox bottom).
 * Used to align Fabric IText (`originY: "bottom"`) onto the PDF text baseline.
 */
export function getFontDescent(
  family: string,
  weight: string | number,
  style: string,
  sizePx: number,
): number {
  const key = buildKey(family, weight, style, sizePx);
  const cached = descentCache.get(key);
  if (cached !== undefined) return cached;

  const ctx = getMeasuringCtx();
  if (!ctx) {
    descentCache.set(key, 0);
    return 0;
  }
  const sizeQuant = quantSize(sizePx);
  ctx.font = `${style} ${weight} ${sizeQuant}px ${family}`;
  const m = ctx.measureText("Hg");
  const descent =
    (typeof m.fontBoundingBoxDescent === "number"
      ? m.fontBoundingBoxDescent
      : 0) ||
    (typeof m.actualBoundingBoxDescent === "number"
      ? m.actualBoundingBoxDescent
      : 0) ||
    sizeQuant * 0.2;
  descentCache.set(key, descent);
  return descent;
}

/**
 * Returns the font's typographic ascent in CSS pixels (baseline up to bbox top).
 * Pairs with getFontDescent to compute total glyph-bbox height for tight masks.
 */
export function getFontAscent(
  family: string,
  weight: string | number,
  style: string,
  sizePx: number,
): number {
  const key = buildKey(family, weight, style, sizePx);
  const cached = ascentCache.get(key);
  if (cached !== undefined) return cached;

  const ctx = getMeasuringCtx();
  if (!ctx) {
    ascentCache.set(key, sizePx * 0.8);
    return sizePx * 0.8;
  }
  const sizeQuant = quantSize(sizePx);
  ctx.font = `${style} ${weight} ${sizeQuant}px ${family}`;
  const m = ctx.measureText("Hg");
  const ascent =
    (typeof m.fontBoundingBoxAscent === "number"
      ? m.fontBoundingBoxAscent
      : 0) ||
    (typeof m.actualBoundingBoxAscent === "number"
      ? m.actualBoundingBoxAscent
      : 0) ||
    sizeQuant * 0.8;
  ascentCache.set(key, ascent);
  return ascent;
}

/** Measured advance width of `str` in CSS pixels for the given font. Cached. */
export function measureGlyphRunWidth(
  family: string,
  weight: string | number,
  style: string,
  sizePx: number,
  str: string,
): number {
  const sizeQuant = quantSize(sizePx);
  const key = `${family}|${weight}|${style}|${sizeQuant}|${str}`;
  const cached = widthCache.get(key);
  if (cached !== undefined) return cached;

  const ctx = getMeasuringCtx();
  if (!ctx) {
    const fallback = str.length * sizeQuant * 0.5;
    widthCache.set(key, fallback);
    return fallback;
  }
  ctx.font = `${style} ${weight} ${sizeQuant}px ${family}`;
  const w = ctx.measureText(str).width;
  widthCache.set(key, w);
  return w;
}
