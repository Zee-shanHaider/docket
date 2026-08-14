/**
 * Walks a PDF.js operator list to find the page rectangles where embedded
 * raster images are painted. Used by the "delete existing image" tool so
 * the UI can show a per-image trash overlay.
 *
 * PDF rendering paints an image by combining the current transform matrix
 * (CTM) with a unit square (0,0)-(1,1) in image space; the four corners,
 * once transformed, give the page rectangle.
 */

import { OPS } from "pdfjs-dist";
import type { PDFOperatorList } from "../types/pdfItems";

export type PdfImageRegion = {
  id: string;
  /** Bounds in PDF user space (origin bottom-left, no rotation applied). */
  pdfBounds: { minX: number; minY: number; maxX: number; maxY: number };
};

type Mat6 = [number, number, number, number, number, number];

const IDENT: Mat6 = [1, 0, 0, 1, 0, 0];

function mul(a: Mat6, b: Mat6): Mat6 {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function apply(m: Mat6, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** Minimum PDF-unit side length to count as a real image (filters spacers). */
const MIN_DIMENSION = 6;

export function extractImageRegions(
  operatorList: PDFOperatorList,
  pageNum: number,
): PdfImageRegion[] {
  const regions: PdfImageRegion[] = [];
  // Stack of CTMs; each entry is the matrix in effect inside that q/Q block.
  const stack: Mat6[] = [[...IDENT]];

  const fnArray = operatorList.fnArray;
  const argsArray = operatorList.argsArray;
  for (let i = 0; i < fnArray.length; i++) {
    const op = fnArray[i];
    const args = argsArray[i] as unknown[];

    if (op === OPS.save) {
      const top = stack[stack.length - 1]!;
      stack.push([...top] as Mat6);
    } else if (op === OPS.restore) {
      stack.pop();
      if (stack.length === 0) stack.push([...IDENT]);
    } else if (op === OPS.transform) {
      // Args may be a flat number[] (a,b,c,d,e,f) or a nested array.
      const flat = (Array.isArray(args[0]) ? (args[0] as number[]) : (args as number[])) as number[];
      const t: Mat6 = [
        flat[0] ?? 1,
        flat[1] ?? 0,
        flat[2] ?? 0,
        flat[3] ?? 1,
        flat[4] ?? 0,
        flat[5] ?? 0,
      ];
      stack[stack.length - 1] = mul(stack[stack.length - 1]!, t);
    } else if (op === OPS.paintFormXObjectBegin) {
      // A form XObject does an implicit save + applies its own matrix.
      // args[0] is the form's transform matrix. Track it so any images
      // painted INSIDE the form get the right page coordinates.
      const top = stack[stack.length - 1]!;
      stack.push([...top] as Mat6);
      const m = args[0];
      if (Array.isArray(m) && m.length >= 6) {
        const t: Mat6 = [
          (m[0] as number) ?? 1,
          (m[1] as number) ?? 0,
          (m[2] as number) ?? 0,
          (m[3] as number) ?? 1,
          (m[4] as number) ?? 0,
          (m[5] as number) ?? 0,
        ];
        stack[stack.length - 1] = mul(stack[stack.length - 1]!, t);
      }
    } else if (op === OPS.paintFormXObjectEnd) {
      stack.pop();
      if (stack.length === 0) stack.push([...IDENT]);
    } else if (
      op === OPS.paintImageXObject ||
      op === OPS.paintImageMaskXObject ||
      op === OPS.paintInlineImageXObject
    ) {
      const ctm = stack[stack.length - 1]!;
      const corners: Array<[number, number]> = [
        apply(ctm, 0, 0),
        apply(ctm, 1, 0),
        apply(ctm, 1, 1),
        apply(ctm, 0, 1),
      ];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [x, y] of corners) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      const width = maxX - minX;
      const height = maxY - minY;
      if (
        Number.isFinite(width) &&
        Number.isFinite(height) &&
        width >= MIN_DIMENSION &&
        height >= MIN_DIMENSION
      ) {
        regions.push({
          id: `img-${pageNum}-${i}`,
          pdfBounds: { minX, minY, maxX, maxY },
        });
      }
    }
  }
  return regions;
}
