/* eslint-disable @typescript-eslint/no-explicit-any */
import { Canvas, IText, config, type FabricObject } from "fabric";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import type { RenderTask } from "pdfjs-dist";
import type { TextItem, TextMarkedContent } from "../types/pdfItems";
import {
  applyCanvasToolMode,
  attachFabricCanvasTools,
  isWhiteoutObject,
} from "../lib/fabricCanvasTools";
import {
  addFabricImageFromFile,
  createFabricImageFromFile,
  createFabricImageFromDataUrl,
  pickImageFilesFromDataTransfer,
} from "../lib/insertFabricImage";
import {
  armFabricObjectPlacement,
  type PlacementHandle,
} from "../lib/fabricObjectPlacement";
import {
  addFormFieldsToCanvas,
  createFabricFormField,
} from "../lib/fabricFormField";
import { attachFabricHistoryToCanvas } from "../lib/attachFabricHistoryToCanvas";
import { fabricHistoryRuntime } from "../lib/fabricHistoryRuntime";
import { markFabricHistoryUser } from "../lib/fabricHistoryHelpers";
import {
  addPdfLinksToCanvas,
  applyPdfLinksLockState,
  createFabricPdfLink,
} from "../lib/fabricPdfLink";
import { LinkPropertiesPopover } from "./LinkPropertiesPopover";
import {
  applyPageOverlayToCanvas,
  capturePageOverlay,
} from "../lib/pageOverlaySnapshot";
import {
  attachPdfNativeTextPersistence,
  applyPdfNativeTextOverridesToCanvas,
  paintPdfTextMaskLayer,
} from "../lib/pdfNativeTextPersistence";
import {
  isTextItem,
  pdfTextRunId,
  pdfTextItemToItextOptions,
} from "../lib/pdfTextToFabric";
import { getCachedPageData } from "../utils/pdfCache";
import { isRTL, getVisualOrder } from "../utils/bidiHelper";
import { extractColorForText } from "../utils/colorExtractor";
import { mapPdfFont } from "../utils/fontMapper";
import {
  pdfBoundsToViewportRect,
  pdfTextItemToTightPdfBounds,
} from "../lib/pdfTextGeometry";
import {
  colorsAreClose,
  parseColorToRGB,
  rgbToHex,
  sampleTextRegionColors,
} from "../lib/pdfPixelSampling";
import {
  extractImageRegions,
  type PdfImageRegion,
} from "../lib/pdfImageRegions";
import type { FormFieldType } from "../types/formFields";
import type { HistoryFabricType } from "../types/fabricHistory";
import { usePdfEditorStore } from "../store/pdfEditorStore";

type PDFPageProps = {
  pageNum: number;
  containerWidth: number;
  onInView: (num: number) => void;
  onSelectionIText: (t: IText | null) => void;
};

/** Detects near-white text colors so we don't render edited text invisible against the white mask. */
function isNearWhite(color: string): boolean {
  const m = color.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!m) {
    const hex = color.replace(/^#/, "");
    if (hex.length === 3 || hex.length === 6) {
      const expand =
        hex.length === 3
          ? hex
              .split("")
              .map((c) => c + c)
              .join("")
          : hex;
      const r = parseInt(expand.slice(0, 2), 16);
      const g = parseInt(expand.slice(2, 4), 16);
      const b = parseInt(expand.slice(4, 6), 16);
      if ([r, g, b].every((n) => Number.isFinite(n))) {
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.95;
      }
    }
    return false;
  }
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.95;
}

export function PDFPage({
  pageNum,
  containerWidth,
  onInView,
  onSelectionIText,
}: PDFPageProps) {
  const pdf = usePdfEditorStore((s) => s.pdf);
  const zoomLevel = usePdfEditorStore((s) => s.zoomLevel);
  const activeTool = usePdfEditorStore((s) => s.activeTool);
  const annotateVariant = usePdfEditorStore((s) => s.annotateVariant);
  const freehandHighlightColor = usePdfEditorStore(
    (s) => s.freehandHighlightColor,
  );
  const deleteImageMode = usePdfEditorStore((s) => s.deleteImageMode);
  const addMaskedRegion = usePdfEditorStore((s) => s.addMaskedRegion);
  const addHistory = usePdfEditorStore((s) => s.addHistory);
  const pageMaskedRegions = usePdfEditorStore((s) =>
    s.maskedRegions.get(pageNum),
  );
  const registerFabric = usePdfEditorStore((s) => s.registerFabric);
  const unregisterFabricPage = usePdfEditorStore((s) => s.unregisterFabricPage);
  const pendingImageInsert = usePdfEditorStore((s) => s.pendingImageInsert);
  const clearPendingImageInsert = usePdfEditorStore(
    (s) => s.clearPendingImageInsert,
  );
  const enqueueImageInsert = usePdfEditorStore((s) => s.enqueueImageInsert);
  const setActiveTool = usePdfEditorStore((s) => s.setActiveTool);
  const currentPage = usePdfEditorStore((s) => s.currentPage);
  const pendingSignature = usePdfEditorStore((s) => s.pendingSignature);
  const clearPendingSignatureDataUrl = usePdfEditorStore(
    (s) => s.clearPendingSignatureDataUrl,
  );
  const pendingStampInsert = usePdfEditorStore((s) => s.pendingStampInsert);
  const clearPendingStampInsert = usePdfEditorStore(
    (s) => s.clearPendingStampInsert,
  );
  const pendingTextInsert = usePdfEditorStore((s) => s.pendingTextInsert);
  const clearPendingTextInsert = usePdfEditorStore(
    (s) => s.clearPendingTextInsert,
  );

  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);

  const rasterScaleRef = useRef(1);
  const fabricHostRef = useRef<HTMLDivElement>(null);
  const fabricInstanceRef = useRef<Canvas | null>(null);
  // Snapshot of the latest PDF.js viewport + text content for this page,
  // used by the text-aware Annotate callback to find native text under a drag.
  const pageRenderRef = useRef<{
    viewport: import("pdfjs-dist").PageViewport;
    textContent: import("../types/pdfItems").PdfTextContent;
  } | null>(null);
  // Embedded PDF image rects (canvas-pixel coords) used by the
  // "delete existing image" hover-trash overlay.
  const [pdfImageRects, setPdfImageRects] = useState<
    Array<{
      id: string;
      left: number;
      top: number;
      width: number;
      height: number;
      pdfBounds: PdfImageRegion["pdfBounds"];
    }>
  >([]);
  const repaintMaskRef = useRef<() => void>(() => {});
  const pageRef = useRef<HTMLDivElement>(null);

  type HoverRect = { left: number; top: number; width: number; height: number };
  const textHoverRectsRef = useRef<HoverRect[]>([]);
  const hoverTextRectRef = useRef<HoverRect | null>(null);
  const [hoverTextRect, setHoverTextRect] = useState<HoverRect | null>(null);

  const placementHandleRef = useRef<PlacementHandle | null>(null);

  const [overlayCanvas, setOverlayCanvas] = useState<Canvas | null>(null);

  // Intersection Observer to detect current page
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          onInView(pageNum);
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNum, onInView]);

  useEffect(() => {
    if (!pdf || containerWidth <= 0) return;

    const pdfCanvas = pdfCanvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    const fabricHostEl = fabricHostRef.current;
    if (!pdfCanvas || !maskCanvas || !fabricHostEl) return;

    const ac = new AbortController();
    const { signal } = ac;
    let renderTask: RenderTask | null = null;
    let detachFabricTools: (() => void) | null = null;
    let detachFabricHistory: (() => void) | null = null;
    let detachPdfNativePersistence: (() => void) | null = null;

    void (async () => {
      // Capture final snapshot on unmount
      if (fabricInstanceRef.current) {
        const snap = capturePageOverlay(fabricInstanceRef.current);
        usePdfEditorStore.getState().savePageOverlaySnapshot(pageNum, snap);
      }

      const page = await pdf.getPage(pageNum);
      if (signal.aborted) return;

      const base = page.getViewport({ scale: 1 });
      const fitScale = (containerWidth - 32) / base.width;
      const scale = fitScale * zoomLevel;
      const viewport = page.getViewport({ scale });

      const w = Math.floor(viewport.width);
      const h = Math.floor(viewport.height);

      const rasterScale = Math.min(window.devicePixelRatio || 1, 3);
      rasterScaleRef.current = rasterScale;

      // Drive Fabric's retina scaling off the same capped factor as the PDF
      // bitmap. With enableRetinaScaling (set below), Fabric reads this value
      // when sizing the overlay's backing store, so edited/replacement text and
      // shapes are drawn at device pixel density instead of being stretched
      // from 1x — which is what made inline text edits look blurry on mobile.
      // Capping at 3 mirrors the bitmap cap and avoids oversized buffers.
      config.configure({ devicePixelRatio: rasterScale });

      pdfCanvas.width = Math.floor(w * rasterScale);
      pdfCanvas.height = Math.floor(h * rasterScale);
      pdfCanvas.style.width = `${w}px`;
      pdfCanvas.style.height = `${h}px`;
      maskCanvas.width = w;
      maskCanvas.height = h;

      // Ensure a white background before PDF.js settles in (fixes "black page" issues)
      const ctx = pdfCanvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, pdfCanvas.width, pdfCanvas.height);
      }

      renderTask = page.render({
        canvas: pdfCanvas,
        viewport,
        // Scale the PDF.js draw matrix to match the high-res bitmap above.
        transform:
          rasterScale !== 1
            ? [rasterScale, 0, 0, rasterScale, 0, 0]
            : undefined,
      });

      try {
        await renderTask.promise;
      } catch {
        /* RenderingCancelledException */
      }
      if (signal.aborted) return;

      // Eagerly load text content so the text-aware Annotate callback can
      // find native PDF text rects (no extra await on drag-finish). Also
      // extract image rects so the "delete existing image" hover overlay
      // has fresh data right after a (re-)render.
      try {
        const cached = await getCachedPageData(page, pageNum);
        if (!signal.aborted) {
          pageRenderRef.current = {
            viewport,
            textContent: cached.textContent,
          };
          const regions = extractImageRegions(cached.operatorList, pageNum);
          const rects = regions.map((r) => {
            const vp = pdfBoundsToViewportRect(r.pdfBounds, viewport);
            return {
              id: r.id,
              left: vp.left,
              top: vp.top,
              width: vp.width,
              height: vp.height,
              pdfBounds: r.pdfBounds,
            };
          });
          setPdfImageRects(rects);

          // Precompute hover-outline rects for every non-empty text run, using
          // the same tight bounds as the click-to-edit hit test so the dotted
          // outline lines up exactly with what a click will edit.
          const hoverRects: HoverRect[] = [];
          for (const it of cached.textContent.items) {
            if (!isTextItem(it)) continue;
            if (!it.str || it.str.trim() === "") continue;
            const fi = mapPdfFont(it.fontName);
            const bounds = pdfTextItemToTightPdfBounds(
              it,
              viewport,
              fi.family,
              fi.weight,
              fi.style,
            );
            hoverRects.push(pdfBoundsToViewportRect(bounds, viewport));
          }
          textHoverRectsRef.current = hoverRects;
        }
      } catch {
        /* swallow — annotations will gracefully no-op if data missing */
      }

      fabricHostEl.replaceChildren();
      const fabricEl = document.createElement("canvas");
      fabricHostEl.appendChild(fabricEl);

      const fabricCanvas = new Canvas(fabricEl, {
        width: w,
        height: h,
        selection: true,
        enablePointerEvents: true,
        // Don't swallow touch gestures: Fabric otherwise sets
        // `touch-action: none` on the canvas, which blocks the user from
        // scrolling the PDF with their finger. We refine this per-tool below.
        allowTouchScrolling: true,
        backgroundColor: "transparent",
        // Upscale the overlay's backing store to the device pixel ratio (see
        // config.configure above) so overlay content — especially the IText
        // that replaces edited native PDF text — renders crisp on HiDPI/mobile
        // screens. Scene coordinates stay in logical CSS px, so coordinate
        // math, pixel sampling, and the vector export pipeline are unchanged.
        enableRetinaScaling: true,
        preserveObjectStacking: true,
        uniformScaling: true,
        uniScaleKey: "shiftKey",
      });
      fabricInstanceRef.current = fabricCanvas;

      // Drops a new, empty editable text box at a scene point — used for
      // adding free text on top of a whiteout (Sejda-style).
      const addFreeTextAt = (x: number, y: number) => {
        const t = new IText("", {
          left: x,
          top: y,
          originX: "left",
          originY: "top",
          fontSize: 16,
          fill: "#111827",
          fontFamily: "sans-serif",
          editable: true,
          objectCaching: false,
        });
        markFabricHistoryUser(t, "text", "Add text");
        fabricCanvas.add(t);
        fabricCanvas.bringObjectToFront(t);
        fabricCanvas.setActiveObject(t);
        fabricCanvas.requestRenderAll();
        // Remove the box again if the user leaves it empty (no litter).
        t.on("editing:exited", () => {
          if (t.text.trim() === "") {
            fabricCanvas.remove(t);
            fabricCanvas.requestRenderAll();
          }
        });
        requestAnimationFrame(() => {
          t.enterEditing();
          fabricCanvas.requestRenderAll();
        });
        usePdfEditorStore.getState().setActiveTool("select");
      };

      const handleTextEdit = async (opt: any) => {
        const s = usePdfEditorStore.getState();
        const tool = s.activeTool;
        if (tool !== "select" && tool !== "text") return;

        const clickedWhiteout = isWhiteoutObject(opt.target);
        // Clicks on other overlay objects (text, images, forms, links) keep
        // their normal select/edit behavior, so bail. A whiteout, however, is
        // treated as pass-through for the Text tool so the user can drop new
        // text on top of it.
        if (opt.target && !clickedWhiteout) return;

        const { x, y } = fabricCanvas.getScenePoint(opt.e);

        if (clickedWhiteout) {
          if (tool === "text") addFreeTextAt(x, y);
          return;
        }

        const { textContent, operatorList } = await getCachedPageData(
          page,
          pageNum,
        );

        const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

        const item = textContent.items.find(
          (it: TextItem | TextMarkedContent) => {
            if (!isTextItem(it)) return false;
            const fi = mapPdfFont(it.fontName);
            const bounds = pdfTextItemToTightPdfBounds(
              it,
              viewport,
              fi.family,
              fi.weight,
              fi.style,
            );
            return (
              pdfX >= bounds.minX &&
              pdfX <= bounds.maxX &&
              pdfY >= bounds.minY &&
              pdfY <= bounds.maxY
            );
          },
        );

        if (item && isTextItem(item)) {
          const fontInfo = mapPdfFont(item.fontName);
          const rawColor = extractColorForText(operatorList, item.str);
          const isRtl = isRTL(item.str);
          const visualText = getVisualOrder(item.str);

          const originalPdfBounds = pdfTextItemToTightPdfBounds(
            item,
            viewport,
            fontInfo.family,
            fontInfo.weight,
            fontInfo.style,
          );

          // ── Pixel-sampling reconciliation (see fix for points 4 / 5 / 6) ──
          const viewportRect = pdfBoundsToViewportRect(
            originalPdfBounds,
            viewport,
          );
          const pdfCtx = pdfCanvas.getContext("2d");
          let sampledFill = "#ffffff";
          let color = isNearWhite(rawColor) ? "#111827" : rawColor;
          if (pdfCtx) {
            // viewportRect is in logical coords; the raster bitmap is scaled by
            // rasterScale, so map the rect into bitmap pixels before sampling.
            const rs = rasterScaleRef.current;
            const sampled = sampleTextRegionColors(pdfCtx, {
              left: viewportRect.left * rs,
              top: viewportRect.top * rs,
              width: viewportRect.width * rs,
              height: viewportRect.height * rs,
            });
            sampledFill = rgbToHex(sampled.background);

            const extractedRGB = parseColorToRGB(rawColor);
            const extractionMatchesBackground =
              extractedRGB !== null &&
              colorsAreClose(extractedRGB, sampled.background);
            const extractionLikelyDefaulted =
              extractedRGB !== null &&
              extractedRGB.r === 0 &&
              extractedRGB.g === 0 &&
              extractedRGB.b === 0;
            if (
              sampled.foreground &&
              (extractedRGB === null ||
                extractionMatchesBackground ||
                extractionLikelyDefaulted)
            ) {
              color = rgbToHex(sampled.foreground);
            }
            const finalRGB = parseColorToRGB(color);
            if (finalRGB && colorsAreClose(finalRGB, sampled.background, 18)) {
              const bgLum =
                (0.2126 * sampled.background.r +
                  0.7152 * sampled.background.g +
                  0.0722 * sampled.background.b) /
                255;
              color = bgLum > 0.6 ? "#111827" : "#ffffff";
            }
          }

          s.addMaskedRegion(pageNum, originalPdfBounds, sampledFill);

          const opts = pdfTextItemToItextOptions(
            item,
            viewport,
            textContent.styles,
            {
              family: fontInfo.family,
              weight: fontInfo.weight,
              style: fontInfo.style,
            },
          );

          const text = new IText(visualText, {
            ...opts,
            fill: color,
            direction: isRtl ? "rtl" : "ltr",
            textAlign: isRtl ? "right" : "left",
            data: {
              pdfTextSource: true as const,
              runId: pdfTextRunId(pageNum, Date.now()),
              originalPdfBounds,
            },
          });
          markFabricHistoryUser(text, "text", "Edit text");

          fabricCanvas.add(text);
          fabricCanvas.setActiveObject(text);
          fabricCanvas.requestRenderAll();
          // Defer enterEditing one frame so Fabric has measured the new IText
          // before edit mode positions the hidden textarea / cursor — avoids
          // the "blank white box, no text" symptom.
          requestAnimationFrame(() => {
            text.enterEditing();
            text.selectAll();
            fabricCanvas.requestRenderAll();
          });
        } else if (textContent.items.length === 0) {
          s.showToast(
            "This region contains scanned content and cannot be edited as text",
          );
        }
      };

      fabricCanvas.on("mouse:dblclick", handleTextEdit);

      // Single click on PDF text enters edit mode. Track press position so a
      // drag (e.g. drag-to-select rectangle) doesn't trigger an edit on release.
      let downX: number | null = null;
      let downY: number | null = null;
      let downAt = 0;
      // A click counts as "empty space" when there's no target, or when the
      // Text tool clicks a whiteout (so text can be dropped on top of it).
      const isTextPassThrough = (target: unknown) =>
        !target ||
        (usePdfEditorStore.getState().activeTool === "text" &&
          isWhiteoutObject(target as any));
      fabricCanvas.on("mouse:down", (opt) => {
        if (!isTextPassThrough(opt.target)) {
          downX = downY = null;
          return;
        }
        try {
          const { x, y } = fabricCanvas.getScenePoint(opt.e);
          downX = x;
          downY = y;
          downAt = Date.now();
        } catch {
          downX = downY = null;
        }
      });
      fabricCanvas.on("mouse:up", (opt) => {
        const sx = downX;
        const sy = downY;
        downX = downY = null;
        if (sx === null || sy === null) return;
        if (!isTextPassThrough(opt.target)) return;
        try {
          const { x, y } = fabricCanvas.getScenePoint(opt.e);
          const dragged = Math.abs(x - sx) > 5 || Math.abs(y - sy) > 5;
          const tooSlow = Date.now() - downAt > 500;
          if (dragged || tooSlow) return;
        } catch {
          return;
        }
        void handleTextEdit(opt);
      });

      const clearHoverRect = () => {
        if (hoverTextRectRef.current) {
          hoverTextRectRef.current = null;
          setHoverTextRect(null);
        }
      };
      const handleHoverMove = (opt: any) => {
        const tool = usePdfEditorStore.getState().activeTool;
        if (
          (tool !== "select" && tool !== "text") ||
          !isTextPassThrough(opt.target)
        ) {
          clearHoverRect();
          return;
        }
        let point: { x: number; y: number };
        try {
          point = fabricCanvas.getScenePoint(opt.e);
        } catch {
          clearHoverRect();
          return;
        }
        let found: HoverRect | null = null;
        for (const r of textHoverRectsRef.current) {
          if (
            point.x >= r.left &&
            point.x <= r.left + r.width &&
            point.y >= r.top &&
            point.y <= r.top + r.height
          ) {
            found = r;
            break;
          }
        }
        const prev = hoverTextRectRef.current;
        if (found) {
          if (
            !prev ||
            prev.left !== found.left ||
            prev.top !== found.top ||
            prev.width !== found.width ||
            prev.height !== found.height
          ) {
            hoverTextRectRef.current = found;
            setHoverTextRect(found);
          }
        } else {
          clearHoverRect();
        }
      };
      fabricCanvas.on("mouse:move", handleHoverMove);
      fabricCanvas.on("mouse:out", clearHoverRect);

      if (signal.aborted) {
        await fabricCanvas.dispose();
        return;
      }

      fabricHistoryRuntime.runSuppressed(() => {
        // addPdfTextItemsToCanvas removed (using lazy extraction)
        applyPdfNativeTextOverridesToCanvas(pageNum, fabricCanvas, w, h);
        addFormFieldsToCanvas(
          fabricCanvas,
          usePdfEditorStore.getState().formFields,
          pageNum,
          w,
          h,
        );
        addPdfLinksToCanvas(
          fabricCanvas,
          usePdfEditorStore.getState().pdfLinks,
          pageNum,
          w,
          h,
          usePdfEditorStore.getState().activeTool === "links",
        );
      });

      if (signal.aborted) {
        await fabricCanvas.dispose();
        return;
      }

      // Restore snapshot
      const snapshot = usePdfEditorStore
        .getState()
        .pageOverlaySnapshots.get(pageNum);
      if (snapshot) {
        await applyPageOverlayToCanvas(fabricCanvas, snapshot);
      }

      if (signal.aborted) {
        await fabricCanvas.dispose();
        return;
      }

      const store = usePdfEditorStore.getState;

      registerFabric(pageNum, fabricCanvas);

      const historyApi = attachFabricHistoryToCanvas(
        fabricCanvas,
        () => pageNum,
        (partial) => store().addHistory(partial),
      );
      detachFabricHistory = historyApi.dispose;

      const maskCtx = maskCanvas.getContext("2d");
      const repaintMask = () => {
        if (maskCtx) {
          paintPdfTextMaskLayer(maskCtx, fabricCanvas, viewport, pageNum);
        }
      };
      repaintMask();
      repaintMaskRef.current = repaintMask;

      detachPdfNativePersistence = attachPdfNativeTextPersistence(
        fabricCanvas,
        pageNum,
        repaintMask,
      );

      detachFabricTools = attachFabricCanvasTools(
        fabricCanvas,
        {
          getActiveTool: () => store().activeTool,
          getShapeVariant: () => store().shapeVariant,
          getAnnotateVariant: () => store().annotateVariant,
          getFormFieldVariant: () => store().formFieldVariant,
          getCurrentPage: () => pageNum,
        },
        {
          addCommentAt: (p, sx, sy) => store().addCommentAt(p, sx, sy),
          onSelectionIText: (t) => {
            onSelectionIText(t);
          },
          onSelectionFormField: (id) => store().setSelectedFormFieldId(id),
          onFormFieldBox: (args) => {
            const s = store();
            const position = {
              x: args.left / args.canvasW,
              y: args.top / args.canvasH,
            };
            const size = {
              w: args.width / args.canvasW,
              h: args.height / args.canvasH,
            };
            const t = args.variant as FormFieldType;
            const meta = s.addFormField({
              page: args.page,
              type: t,
              name: "",
              position,
              size,
              options: t === "dropdown" ? ["Option 1", "Option 2"] : [],
              required: false,
              placeholder: "",
              radioGroupName: "",
              radioOptionId: "",
              buttonLabel: t === "button" ? "Button" : "",
              borderColor: "#dc2626",
              textColor: "#9ca3af",
              fontSize: 14,
            });
            const g = createFabricFormField(
              meta,
              fabricCanvas.getWidth(),
              fabricCanvas.getHeight(),
            );
            markFabricHistoryUser(g, "form", "Form field");
            g.set({
              selectable: true,
              evented: true,
              hasControls: true,
              hasBorders: true,
            });
            g.setCoords();
            fabricCanvas.add(g);
            fabricCanvas.bringObjectToFront(g);
            fabricCanvas.setActiveObject(g);
            fabricCanvas.requestRenderAll();
            s.setSelectedFormFieldId(meta.id);
            s.setActiveTool("select");
          },
          onFormFieldGeometryCommit: (fieldId, position, size) => {
            store().updateFormField(fieldId, { position, size });
          },
          onLinkBoxDrawn: (args) => {
            const s = store();
            const position = {
              x: args.left / args.canvasW,
              y: args.top / args.canvasH,
            };
            const size = {
              w: args.width / args.canvasW,
              h: args.height / args.canvasH,
            };
            const entry = s.addPdfLink({
              page: args.page,
              position,
              size,
            });
            const cw0 = fabricCanvas.getWidth();
            const ch0 = fabricCanvas.getHeight();
            const linkRect = createFabricPdfLink(
              entry,
              cw0,
              ch0,
              s.activeTool === "links",
            );
            fabricCanvas.add(linkRect);
            fabricCanvas.bringObjectToFront(linkRect);
            fabricCanvas.setActiveObject(linkRect);
            s.setSelectedPdfLinkId(entry.id);
            fabricCanvas.requestRenderAll();
          },
          onLinkClicked: (id) => {
            store().setSelectedPdfLinkId(id);
          },
          onPdfLinkGeometryCommit: () => {
            // Geometry updated in store
          },
          onCommentPinMoved: (id, sx, sy) => {
            store().updateCommentPosition(id, sx, sy);
          },
          setActiveTool: (t) => store().setActiveTool(t),
          onManualHistoryAdd: (o) => historyApi.manualRecordAdd(o),
          getNativeTextRectsInRegion: (leftPx, topPx, widthPx, heightPx) => {
            const ctx = pageRenderRef.current;
            if (!ctx) return [];
            const { viewport: vp, textContent } = ctx;
            // Convert the canvas-pixel rect to PDF coords. The viewport API
            // maps viewport pixel ↔ PDF point.
            const a = vp.convertToPdfPoint(leftPx, topPx) as [number, number];
            const b = vp.convertToPdfPoint(
              leftPx + widthPx,
              topPx + heightPx,
            ) as [number, number];
            const pdfMinX = Math.min(a[0], b[0]);
            const pdfMaxX = Math.max(a[0], b[0]);
            const pdfMinY = Math.min(a[1], b[1]);
            const pdfMaxY = Math.max(a[1], b[1]);

            const rects: Array<{
              left: number;
              top: number;
              width: number;
              height: number;
            }> = [];
            for (const it of textContent.items) {
              if (!isTextItem(it)) continue;
              const text = it.str;
              if (!text || text.trim() === "") continue;
              const fi = mapPdfFont(it.fontName);
              const bounds = pdfTextItemToTightPdfBounds(
                it,
                vp,
                fi.family,
                fi.weight,
                fi.style,
              );
              // Reject if completely outside in either axis.
              if (
                bounds.maxX < pdfMinX ||
                bounds.minX > pdfMaxX ||
                bounds.maxY < pdfMinY ||
                bounds.minY > pdfMaxY
              ) {
                continue;
              }
              rects.push(pdfBoundsToViewportRect(bounds, vp));
            }
            return rects;
          },
        },
      );

      applyCanvasToolMode(
        fabricCanvas,
        store().activeTool,
        store().annotateVariant,
        { freehandHighlightColor: store().freehandHighlightColor },
      );

      setOverlayCanvas(fabricCanvas);
    })();

    return () => {
      ac.abort();

      const inst = fabricInstanceRef.current;

      if (detachFabricHistory) detachFabricHistory();
      if (detachPdfNativePersistence) detachPdfNativePersistence();
      if (detachFabricTools) detachFabricTools();

      if (inst) {
        const snap = capturePageOverlay(inst);
        usePdfEditorStore
          .getState()
          .savePageOverlaySnapshot(
            pageNum,
            snap.objects.length > 0 ? snap : null,
          );
      }

      fabricInstanceRef.current = null;
      pageRenderRef.current = null;
      textHoverRectsRef.current = [];
      hoverTextRectRef.current = null;
      setHoverTextRect(null);
      setPdfImageRects([]);
      fabricHostEl.replaceChildren();
      unregisterFabricPage(pageNum);

      void (async () => {
        if (inst) await inst.dispose();
      })();
    };
  }, [
    pdf,
    pageNum,
    zoomLevel,
    containerWidth,
    onInView,
    onSelectionIText,
    registerFabric,
    unregisterFabricPage,
  ]);

  // Sync tool mode
  useEffect(() => {
    if (!overlayCanvas) return;
    applyCanvasToolMode(overlayCanvas, activeTool, annotateVariant, {
      freehandHighlightColor,
    });
    applyPdfLinksLockState(overlayCanvas, activeTool === "links");
    // Drop any stale hover outline when leaving the text-editing tools.
    if (activeTool !== "select" && activeTool !== "text") {
      hoverTextRectRef.current = null;
      setHoverTextRect(null);
    }
  }, [overlayCanvas, activeTool, annotateVariant, freehandHighlightColor]);

  // Touch scrolling: decide when the browser may pan the page vs. when the
  // canvas keeps the gesture for itself.
  //   • drawing/creation tools always need the drag  -> capture it
  //   • an object is selected -> a drag is meant to move it -> capture it
  //   • otherwise (empty select/text) -> let the browser scroll the PDF
  useEffect(() => {
    if (!overlayCanvas) return;
    const upper = overlayCanvas.upperCanvasEl;
    if (!upper) return;

    const toolNeedsCanvas =
      activeTool === "draw" ||
      activeTool === "shapes" ||
      activeTool === "annotate" ||
      activeTool === "whiteout" ||
      activeTool === "forms" ||
      activeTool === "links";

    const syncTouchAction = () => {
      const hasSelection = !!overlayCanvas.getActiveObject();
      // eslint-disable-next-line react-hooks/immutability
      upper.style.touchAction =
        toolNeedsCanvas || hasSelection ? "none" : "manipulation";
    };

    syncTouchAction();
    overlayCanvas.on("selection:created", syncTouchAction);
    overlayCanvas.on("selection:updated", syncTouchAction);
    overlayCanvas.on("selection:cleared", syncTouchAction);
    return () => {
      overlayCanvas.off("selection:created", syncTouchAction);
      overlayCanvas.off("selection:updated", syncTouchAction);
      overlayCanvas.off("selection:cleared", syncTouchAction);
    };
  }, [overlayCanvas, activeTool]);

  // Clear selection if this page is no longer the "current" one?
  // Actually, Fabric handles its own selection per canvas.
  // But we might want to discard selection on other canvases when one is clicked.
  useEffect(() => {
    if (currentPage !== pageNum && overlayCanvas) {
      overlayCanvas.discardActiveObject();
      overlayCanvas.requestRenderAll();
    }
  }, [currentPage, pageNum, overlayCanvas]);

  // Repaint the white-out mask whenever this page's masked regions change —
  // an image deletion, or an undo/redo of one — so the canvas tracks the store.
  useEffect(() => {
    repaintMaskRef.current();
  }, [pageMaskedRegions]);

  // Images covered by a masked region are "deleted": hide their trash overlay.
  // Deriving this (instead of mutating local state on delete) lets undo/redo of
  // a deletion restore the overlay automatically when the region is added back.
  const visibleImageRects = useMemo(() => {
    const masks = pageMaskedRegions ?? [];
    return pdfImageRects.filter(
      (r) =>
        !masks.some(
          (m) =>
            m.bounds.minX === r.pdfBounds.minX &&
            m.bounds.minY === r.pdfBounds.minY,
        ),
    );
  }, [pdfImageRects, pageMaskedRegions]);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!pickImageFilesFromDataTransfer(e.dataTransfer).length) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      const files = pickImageFilesFromDataTransfer(e.dataTransfer);
      if (!files.length) return;
      e.preventDefault();
      e.stopPropagation();
      const c = fabricInstanceRef.current;
      if (!c) {
        enqueueImageInsert(files[0]!);
        setActiveTool("select");
        return;
      }
      void (async () => {
        for (const f of files) {
          try {
            await addFabricImageFromFile(c, f);
          } catch (err) {
            console.error("[PDFPage] drop image failed", err);
          }
        }
        setActiveTool("select");
      })();
    },
    [enqueueImageInsert, setActiveTool],
  );

  // Arms cursor-follow placement for a freshly created object: it ghosts under
  // the cursor (like the form-field tool) until the user clicks to drop it, so
  // inserted images / signatures / stamps / symbols land where the user is
  // looking instead of at the page center (often scrolled off-screen).
  const beginPlacement = useCallback(
    (
      canvas: Canvas,
      obj: FabricObject,
      historyType: HistoryFabricType,
      historyLabel: string,
    ) => {
      placementHandleRef.current?.cancel();
      placementHandleRef.current = armFabricObjectPlacement(canvas, obj, {
        historyType,
        historyLabel,
        onCommit: () => {
          placementHandleRef.current = null;
          setActiveTool("select");
        },
        onCancel: () => {
          placementHandleRef.current = null;
          setActiveTool("select");
        },
      });
    },
    [setActiveTool],
  );

  // Cancel any in-flight ghost when this page stops being the current one or on
  // unmount, so a half-placed object can't linger on a backgrounded page.
  useEffect(() => {
    if (currentPage !== pageNum && placementHandleRef.current) {
      placementHandleRef.current.cancel();
      placementHandleRef.current = null;
    }
  }, [currentPage, pageNum]);
  useEffect(
    () => () => {
      placementHandleRef.current?.cancel();
      placementHandleRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (currentPage === pageNum && pendingImageInsert && overlayCanvas) {
      const file = pendingImageInsert;
      clearPendingImageInsert();
      void (async () => {
        try {
          const img = await createFabricImageFromFile(overlayCanvas, file);
          if (img) beginPlacement(overlayCanvas, img, "image", "Image");
        } catch (err) {
          console.error("[PDFPage] image insert failed", err);
        }
      })();
    }
  }, [
    currentPage,
    pageNum,
    pendingImageInsert,
    overlayCanvas,
    clearPendingImageInsert,
    beginPlacement,
  ]);

  useEffect(() => {
    if (currentPage === pageNum && pendingSignature && overlayCanvas) {
      const { dataUrl } = pendingSignature;
      clearPendingSignatureDataUrl();
      void (async () => {
        try {
          const img = await createFabricImageFromDataUrl(
            overlayCanvas,
            dataUrl,
            "Signature",
          );
          beginPlacement(overlayCanvas, img, "signature", "Signature");
        } catch (err) {
          console.error("[PDFPage] signature insert failed", err);
        }
      })();
    }
  }, [
    currentPage,
    pageNum,
    pendingSignature,
    overlayCanvas,
    clearPendingSignatureDataUrl,
    beginPlacement,
  ]);

  useEffect(() => {
    if (currentPage === pageNum && pendingStampInsert && overlayCanvas) {
      const { dataUrl, fileName } = pendingStampInsert;
      clearPendingStampInsert();
      void (async () => {
        try {
          const img = await createFabricImageFromDataUrl(
            overlayCanvas,
            dataUrl,
            fileName || "Stamp",
          );
          beginPlacement(overlayCanvas, img, "image", "Stamp");
        } catch (err) {
          console.error("[PDFPage] stamp insert failed", err);
        }
      })();
    }
  }, [
    currentPage,
    pageNum,
    pendingStampInsert,
    overlayCanvas,
    clearPendingStampInsert,
    beginPlacement,
  ]);

  useEffect(() => {
    if (currentPage === pageNum && pendingTextInsert && overlayCanvas) {
      const text = pendingTextInsert;
      clearPendingTextInsert();
      try {
        const t = new IText(text, {
          left: overlayCanvas.getWidth() / 2,
          top: overlayCanvas.getHeight() / 2,
          originX: "center",
          originY: "center",
          fontSize: 28,
          fill: "#111827",
          fontFamily: "sans-serif",
          editable: true,
          objectCaching: false,
        });
        beginPlacement(overlayCanvas, t, "text", "Insert symbol");
      } catch (err) {
        console.error("[PDFPage] symbol insert failed", err);
      }
    }
  }, [
    currentPage,
    pageNum,
    pendingTextInsert,
    overlayCanvas,
    clearPendingTextInsert,
    beginPlacement,
  ]);

  return (
    <div
      ref={pageRef}
      className={`pdf-page-align relative mb-8 flex flex-col transition-opacity duration-300 ${
        pdf ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="absolute -left-10 top-0 hidden h-full flex-col items-center justify-start gap-4 pt-4 lg:flex">
        <div className="rounded-md bg-surface-2 px-2 py-1 text-[11px] font-bold text-muted shadow-sm">
          {pageNum}
        </div>
      </div>

      <div
        className="relative bg-white shadow-[0_8px_32px_rgba(0,0,0,0.15)] ring-1 ring-border"
        onDragEnter={handleDragOver}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => {
          if (currentPage !== pageNum) onInView(pageNum);
        }}
      >
        <canvas
          ref={pdfCanvasRef}
          className="relative z-10 block bg-white"
          aria-hidden
        />
        <canvas
          ref={maskCanvasRef}
          className="pointer-events-none absolute inset-0 z-15 block"
          aria-hidden
        />
        <div
          ref={fabricHostRef}
          className="absolute inset-0 z-20"
          aria-hidden
        />
        {hoverTextRect &&
          (activeTool === "select" || activeTool === "text") && (
            <div
              aria-hidden
              className="pointer-events-none absolute z-25 box-border rounded-[1px] border border-dashed border-accent/70 bg-accent/5"
              style={{
                left: `${hoverTextRect.left}px`,
                top: `${hoverTextRect.top}px`,
                width: `${hoverTextRect.width}px`,
                height: `${hoverTextRect.height}px`,
              }}
            />
          )}
        {deleteImageMode && visibleImageRects.length > 0 && (
          <div className="pointer-events-none absolute inset-0 z-30">
            {visibleImageRects.map((r) => (
              <div
                key={r.id}
                className="group pointer-events-auto absolute box-border border-2 border-dashed border-destructive/30 transition-colors hover:border-destructive/80 hover:bg-destructive/5"
                style={{
                  left: `${r.left}px`,
                  top: `${r.top}px`,
                  width: `${r.width}px`,
                  height: `${r.height}px`,
                }}
              >
                <button
                  type="button"
                  title="Delete this image"
                  aria-label="Delete this image"
                  onClick={(e) => {
                    e.stopPropagation();
                    const pdfCtx =
                      pdfCanvasRef.current?.getContext("2d") ?? null;
                    let fill = "#ffffff";
                    if (pdfCtx) {
                      // r.* are logical coords; scale into the raster bitmap's
                      // pixel space (rendered at rasterScale) before sampling.
                      const rs = rasterScaleRef.current;
                      const sampled = sampleTextRegionColors(pdfCtx, {
                        left: r.left * rs,
                        top: r.top * rs,
                        width: r.width * rs,
                        height: r.height * rs,
                      });
                      fill = rgbToHex(sampled.background);
                    }
                    addMaskedRegion(pageNum, r.pdfBounds, fill);
                    addHistory({
                      kind: "maskedRegion",
                      type: "image",
                      label: "Delete image",
                      pageNumber: pageNum,
                      action: "delete",
                      bounds: r.pdfBounds,
                      fill,
                    });
                  }}
                  className="absolute -top-3 -left-3 flex h-8 w-8 items-center justify-center rounded-full border border-destructive bg-surface text-destructive shadow-lg opacity-0 transition-opacity group-hover:opacity-100 hover:bg-destructive hover:text-white"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
        <LinkPropertiesPopover canvas={overlayCanvas} activeTool={activeTool} />
      </div>
    </div>
  );
}
