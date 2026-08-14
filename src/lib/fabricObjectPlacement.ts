import type { Canvas, FabricObject, TPointerEventInfo } from "fabric";
import { markFabricHistoryUser } from "./fabricHistoryHelpers";
import type { HistoryFabricType } from "../types/fabricHistory";

export type PlacementHandle = { cancel: () => void };

type ObjWithData = FabricObject & {
  data?: { skipFabricHistory?: boolean; placementGhost?: boolean };
};

/** Objects mid-placement carry this flag so snapshots / history ignore them. */
export function isPlacementGhost(o: FabricObject | undefined | null): boolean {
  if (!o) return false;
  return (o as ObjWithData).data?.placementGhost === true;
}

/**
 * Scene-space center of the part of `canvas` currently visible in the browser
 * viewport. Used so the ghost first appears where the user is looking, even on
 * a page that's been scrolled/zoomed so its geometric center is off-screen.
 * Falls back to the canvas center when there's no visible intersection.
 */
function visibleSceneCenter(canvas: Canvas): { x: number; y: number } {
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();
  const fallback = { x: cw / 2, y: ch / 2 };
  const el = canvas.upperCanvasEl ?? canvas.lowerCanvasEl;
  if (!el) return fallback;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return fallback;
  const left = Math.max(rect.left, 0);
  const top = Math.max(rect.top, 0);
  const right = Math.min(rect.right, window.innerWidth);
  const bottom = Math.min(rect.bottom, window.innerHeight);
  if (right <= left || bottom <= top) return fallback;
  const cxClient = (left + right) / 2;
  const cyClient = (top + bottom) / 2;
  return {
    x: ((cxClient - rect.left) / rect.width) * cw,
    y: ((cyClient - rect.top) / rect.height) * ch,
  };
}

/** Clamp a center point so a centered-origin object stays fully on-canvas. */
function clampCenter(
  canvas: Canvas,
  obj: FabricObject,
  x: number,
  y: number,
): { x: number; y: number } {
  const halfW = obj.getScaledWidth() / 2;
  const halfH = obj.getScaledHeight() / 2;
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();
  return {
    x: Math.min(Math.max(x, halfW), Math.max(halfW, cw - halfW)),
    y: Math.min(Math.max(y, halfH), Math.max(halfH, ch - halfH)),
  };
}

/**
 * Arms "drop-on-click" placement for a freshly created (not yet committed)
 * Fabric object: the object becomes a translucent ghost that follows the cursor
 * until the user clicks to drop it — mirroring the form-field ghost so images,
 * signatures, stamps, and symbols land where the user is looking instead of at
 * the page center (which is frequently scrolled off-screen).
 *
 * The object MUST use centered origins (originX / originY = "center"). It is
 * added with history suppressed via `data.skipFabricHistory`; on commit it is
 * re-added so the normal `object:added` history path records a single "add".
 */
export function armFabricObjectPlacement(
  canvas: Canvas,
  obj: FabricObject,
  options: {
    historyType: HistoryFabricType;
    historyLabel: string;
    onCommit?: () => void;
    onCancel?: () => void;
  },
): PlacementHandle {
  const originalOpacity = obj.opacity ?? 1;
  let settled = false;

  const o = obj as ObjWithData;
  if (!o.data) o.data = {};
  o.data.skipFabricHistory = true;
  o.data.placementGhost = true;

  obj.set({
    opacity: Math.min(originalOpacity, 0.55),
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
  });

  const seed = visibleSceneCenter(canvas);
  const start = clampCenter(canvas, obj, seed.x, seed.y);
  obj.set({ left: start.x, top: start.y });
  obj.setCoords();

  // Suspend marquee + target-finding so a click is purely "drop the ghost".
  const prevSelection = canvas.selection;
  const prevSkipTarget = canvas.skipTargetFind;
  const prevCursor = canvas.defaultCursor;
  canvas.selection = false;
  canvas.skipTargetFind = true;
  canvas.defaultCursor = "copy";

  const restoreCanvas = () => {
    canvas.selection = prevSelection;
    canvas.skipTargetFind = prevSkipTarget;
    canvas.defaultCursor = prevCursor;
  };

  canvas.add(obj);
  canvas.bringObjectToFront(obj);
  canvas.requestRenderAll();

  const moveGhost = (e: TPointerEventInfo["e"]) => {
    const p = canvas.getScenePoint(e);
    const c = clampCenter(canvas, obj, p.x, p.y);
    obj.set({ left: c.x, top: c.y });
    obj.setCoords();
    canvas.requestRenderAll();
  };

  const onMove = (opt: TPointerEventInfo) => moveGhost(opt.e);

  const onDown = (opt: TPointerEventInfo) => {
    if (settled) return;
    settled = true;
    const p = canvas.getScenePoint(opt.e);
    const c = clampCenter(canvas, obj, p.x, p.y);
    detach();
    restoreCanvas();

    // Drop the ghost and re-add as a real object so the normal history path
    // records exactly one "add" at the final position.
    canvas.remove(obj);
    o.data!.placementGhost = false;
    obj.set({
      left: c.x,
      top: c.y,
      opacity: originalOpacity,
      selectable: true,
      evented: true,
      hasControls: true,
      hasBorders: true,
    });
    obj.setCoords();
    markFabricHistoryUser(obj, options.historyType, options.historyLabel);
    canvas.add(obj);
    canvas.bringObjectToFront(obj);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
    options.onCommit?.();
  };

  const removeGhost = () => {
    o.data!.placementGhost = false;
    canvas.remove(obj);
    canvas.requestRenderAll();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || settled) return;
    settled = true;
    detach();
    restoreCanvas();
    removeGhost();
    options.onCancel?.();
  };

  function detach() {
    canvas.off("mouse:move", onMove);
    canvas.off("mouse:down", onDown);
    window.removeEventListener("keydown", onKey);
  }

  canvas.on("mouse:move", onMove);
  canvas.on("mouse:down", onDown);
  window.addEventListener("keydown", onKey);

  return {
    cancel: () => {
      if (settled) return;
      settled = true;
      detach();
      restoreCanvas();
      removeGhost();
      options.onCancel?.();
    },
  };
}
