import {
  Canvas,
  FabricImage,
  version as fabricVersion,
  type FabricObject,
} from "fabric";
import { markFabricHistoryUser } from "./fabricHistoryHelpers";

if (import.meta.env.DEV) {
  console.info("[fabric] insertFabricImage using fabric", fabricVersion);
}

const MIME_OK = /^image\/(png|jpeg|jpe?g|svg\+xml|webp)$/i;

function isImageFile(file: File): boolean {
  if (MIME_OK.test(file.type)) return true;
  const n = file.name.toLowerCase();
  return (
    n.endsWith(".png") ||
    n.endsWith(".jpg") ||
    n.endsWith(".jpeg") ||
    n.endsWith(".svg") ||
    n.endsWith(".webp")
  );
}

export function isPlacedFabricImage(
  o: FabricObject | undefined | null,
): o is FabricImage {
  if (!o || !(o instanceof FabricImage)) return false;
  const d = (o as FabricObject & { data?: { tool?: string } }).data;
  return d?.tool === "placedImage";
}

/**
 * Configures a loaded image: fits it to ~85% of the canvas, centers its origin,
 * and tags it as a placed image. Shared by the create / add helpers below.
 */
function configurePlacedImage(
  canvas: Canvas,
  img: FabricImage,
  fileName: string,
): void {
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();
  const maxW = cw * 0.85;
  const maxH = ch * 0.85;
  const iw = img.width || 1;
  const ih = img.height || 1;
  const scale = Math.min(maxW / iw, maxH / ih, 1);

  img.set({
    scaleX: scale,
    scaleY: scale,
    left: cw / 2,
    top: ch / 2,
    originX: "center",
    originY: "center",
    selectable: true,
    evented: true,
    hasControls: true,
    hasBorders: true,
    objectCaching: true,
    opacity: 1,
  });
  Object.assign(img, {
    data: { tool: "placedImage" as const, fileName },
  });
  img.setCoords();
}

/**
 * Builds (but does NOT add) a configured Fabric image from a file, for
 * cursor-follow placement. Returns null for unsupported files.
 */
export async function createFabricImageFromFile(
  canvas: Canvas,
  file: File,
): Promise<FabricImage | null> {
  if (!isImageFile(file)) return null;
  const url = URL.createObjectURL(file);
  // Keep URL alive for session snapshots (zoom support) — not revoked.
  const img = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
  configurePlacedImage(canvas, img, file.name);
  return img;
}

/** Builds (but does NOT add) a configured Fabric image from a data URL. */
export async function createFabricImageFromDataUrl(
  canvas: Canvas,
  dataUrl: string,
  fileName = "Image",
): Promise<FabricImage> {
  const img = await FabricImage.fromURL(dataUrl, { crossOrigin: "anonymous" });
  configurePlacedImage(canvas, img, fileName);
  return img;
}

/**
 * Loads an image via object URL and adds it to the Fabric canvas (Fabric v7: `FabricImage.fromURL`).
 * Coordinates are Fabric scene space (top-left), matching the PDF viewport overlay.
 */
export async function addFabricImageFromFile(
  canvas: Canvas,
  file: File,
): Promise<void> {
  const img = await createFabricImageFromFile(canvas, file);
  if (!img) return;
  markFabricHistoryUser(
    img,
    file.name === "Signature" ? "signature" : "image",
    file.name === "Signature" ? "Signature" : "Image",
  );
  canvas.add(img);
  canvas.bringObjectToFront(img);
  canvas.setActiveObject(img);
  canvas.requestRenderAll();
}

export type FabricDataUrlPlacement =
  | { mode: "center" }
  | { mode: "scene"; x: number; y: number };

/**
 * Adds a raster or SVG data URL as a scaled Fabric image (signatures, pasted assets).
 * `scene` placement uses overlay coordinates with origin at center; values are clamped so the image stays on-canvas.
 */
export async function addFabricImageFromDataUrl(
  canvas: Canvas,
  dataUrl: string,
  fileName = "Image",
  placement: FabricDataUrlPlacement = { mode: "center" },
): Promise<void> {
  const img = await createFabricImageFromDataUrl(canvas, dataUrl, fileName);

  if (placement.mode === "scene") {
    const cw = canvas.getWidth();
    const ch = canvas.getHeight();
    const halfW = img.getScaledWidth() / 2;
    const halfH = img.getScaledHeight() / 2;
    img.set({
      left: Math.min(Math.max(placement.x, halfW), cw - halfW),
      top: Math.min(Math.max(placement.y, halfH), ch - halfH),
    });
    img.setCoords();
  }

  markFabricHistoryUser(
    img,
    fileName === "Signature" ? "signature" : "image",
    fileName === "Signature" ? "Signature" : "Image",
  );
  img.setCoords();

  canvas.add(img);
  canvas.bringObjectToFront(img);
  canvas.setActiveObject(img);
  canvas.requestRenderAll();
}

export function pickImageFilesFromDataTransfer(dt: DataTransfer): File[] {
  const out: File[] = [];
  if (!dt.files?.length) return out;
  for (let i = 0; i < dt.files.length; i++) {
    const f = dt.files.item(i);
    if (f && isImageFile(f)) out.push(f);
  }
  return out;
}
