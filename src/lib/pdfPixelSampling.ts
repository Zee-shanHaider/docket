/**
 * Pixel-sampling helpers used by the "edit native PDF text" flow to recover
 * accurate text and background colors when the operator-list extractor is
 * unreliable (rare paint pipelines, indexed color spaces, etc.).
 */

export type RGB = { r: number; g: number; b: number };

const TRANSPARENT_THRESHOLD = 200;

function rgbDistSq(a: RGB, b: RGB): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

/**
 * Accumulator for one quantized colour bucket. Colours are grouped by their
 * top 4 bits per channel so that anti-aliased pixels collapse into a shared
 * bucket; we keep running channel sums to recover an accurate average colour.
 */
type ColorBucket = { r: number; g: number; b: number; count: number };

const QUANT_SHIFT = 4; // 16 levels per channel

function bumpBucket(
  buckets: Map<number, ColorBucket>,
  r: number,
  g: number,
  b: number,
): void {
  const key =
    ((r >> QUANT_SHIFT) << 8) |
    ((g >> QUANT_SHIFT) << 4) |
    (b >> QUANT_SHIFT);
  const existing = buckets.get(key);
  if (existing) {
    existing.r += r;
    existing.g += g;
    existing.b += b;
    existing.count += 1;
  } else {
    buckets.set(key, { r, g, b, count: 1 });
  }
}

function bucketAverage(bucket: ColorBucket): RGB {
  return {
    r: Math.round(bucket.r / bucket.count),
    g: Math.round(bucket.g / bucket.count),
    b: Math.round(bucket.b / bucket.count),
  };
}

/**
 * Recovers the true background and (optional) foreground colour of a rendered
 * text region by voting on a quantized colour histogram.
 *
 * The background is the *dominant* colour bucket: in a text cell the background
 * fills the majority of pixels even when it is coloured, whereas glyphs are a
 * minority cluster and table gridlines occupy too few pixels to win. This makes
 * the result robust for Excel-style tables, where the old perimeter-median
 * approach sampled directly onto the cell gridlines and returned a wrong grey.
 *
 * `rect` is expected in raster-bitmap pixels (i.e. already scaled by
 * `rasterScale`).
 */
export function sampleTextRegionColors(
  ctx: CanvasRenderingContext2D,
  rect: { left: number; top: number; width: number; height: number },
): { background: RGB; foreground: RGB | null } {
  const WHITE: RGB = { r: 255, g: 255, b: 255 };
  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;

  // Read a slightly expanded block: the thin ring just outside the tight text
  // bounds is clean cell background, which strengthens the background vote.
  const PAD = 2;
  const x0 = Math.max(0, Math.floor(rect.left - PAD));
  const y0 = Math.max(0, Math.floor(rect.top - PAD));
  const x1 = Math.min(canvasW, Math.ceil(rect.left + rect.width + PAD));
  const y1 = Math.min(canvasH, Math.ceil(rect.top + rect.height + PAD));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return { background: WHITE, foreground: null };

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(x0, y0, w, h).data;
  } catch {
    return { background: WHITE, foreground: null };
  }

  // Foreground is searched only inside an inset window so that gridlines sitting
  // on the cell border are excluded — they would otherwise be mistaken for text.
  const insetX = Math.max(1, Math.round(rect.width * 0.12));
  const insetY = Math.max(1, Math.round(rect.height * 0.12));
  const fgX0 = rect.left + insetX;
  const fgX1 = rect.left + rect.width - insetX;
  const fgY0 = rect.top + insetY;
  const fgY1 = rect.top + rect.height - insetY;

  const bgBuckets = new Map<number, ColorBucket>();
  const fgBuckets = new Map<number, ColorBucket>();
  let opaque = 0;

  for (let yy = 0; yy < h; yy++) {
    const py = y0 + yy;
    for (let xx = 0; xx < w; xx++) {
      const idx = (yy * w + xx) * 4;
      if (data[idx + 3]! < TRANSPARENT_THRESHOLD) continue;
      const r = data[idx]!;
      const g = data[idx + 1]!;
      const b = data[idx + 2]!;
      bumpBucket(bgBuckets, r, g, b);
      opaque += 1;
      const px = x0 + xx;
      if (px >= fgX0 && px <= fgX1 && py >= fgY0 && py <= fgY1) {
        bumpBucket(fgBuckets, r, g, b);
      }
    }
  }
  if (opaque === 0) return { background: WHITE, foreground: null };

  // Background = most populated bucket.
  let bgBucket: ColorBucket | null = null;
  for (const bucket of bgBuckets.values()) {
    if (!bgBucket || bucket.count > bgBucket.count) bgBucket = bucket;
  }
  const background = bgBucket ? bucketAverage(bgBucket) : WHITE;

  // Foreground = the most populated bucket (within the inset window) that is
  // clearly distinct from the background. Requiring real population keeps
  // gridlines / JPEG speckle from being mistaken for glyph colour.
  let foreground: RGB | null = null;
  let bestCount = 0;
  for (const bucket of fgBuckets.values()) {
    if (bucket.count <= bestCount) continue;
    const c = bucketAverage(bucket);
    if (rgbDistSq(c, background) < 36 * 36) continue;
    bestCount = bucket.count;
    foreground = c;
  }
  return { background, foreground };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const h = (n: number) => n.toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function parseColorToRGB(input: string | undefined | null): RGB | null {
  if (!input) return null;
  const trimmed = input.trim();
  const rgbMatch = trimmed.match(
    /rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i,
  );
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
    };
  }
  let hex = trimmed.replace(/^#/, "");
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if ([r, g, b].every((n) => Number.isFinite(n))) {
      return { r, g, b };
    }
  }
  return null;
}

export function colorsAreClose(a: RGB, b: RGB, tolerance = 28): boolean {
  return rgbDistSq(a, b) <= tolerance * tolerance;
}
