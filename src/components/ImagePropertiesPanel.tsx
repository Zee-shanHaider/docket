import { Canvas, FabricImage, util, type FabricObject } from "fabric";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  Trash2,
} from "lucide-react";
import { isPlacedFabricImage } from "../lib/insertFabricImage";
import {
  markFabricHistoryUser,
  serializeFabricObjectForHistory,
} from "../lib/fabricHistoryHelpers";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import type { EditorTool } from "../types/editorTools";

type ImagePropertiesPanelProps = {
  canvas: Canvas | null;
  activeTool: EditorTool;
};

export function ImagePropertiesPanel({
  canvas,
  activeTool,
}: ImagePropertiesPanelProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<FabricImage | null>(null);
  const [tick, setTick] = useState(0);
  const [copyMenuOpen, setCopyMenuOpen] = useState(false);

  const bump = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!canvas || activeTool !== "select") return;
    const sync = () => {
      const o = canvas.getActiveObject();
      setTarget(o && isPlacedFabricImage(o) ? o : null);
      setCopyMenuOpen(false);
      bump();
    };
    const onCleared = () => {
      setTarget(null);
      setCopyMenuOpen(false);
    };
    sync();
    canvas.on("selection:created", sync);
    canvas.on("selection:updated", sync);
    canvas.on("selection:cleared", onCleared);
    canvas.on("object:modified", sync);
    return () => {
      canvas.off("selection:created", sync);
      canvas.off("selection:updated", sync);
      canvas.off("selection:cleared", onCleared);
      canvas.off("object:modified", sync);
    };
  }, [canvas, activeTool, bump]);

  useLayoutEffect(() => {
    if (!canvas || !target || !toolbarRef.current) return;
    const el = toolbarRef.current;
    const bound = target.getBoundingRect();
    const br = canvas.upperCanvasEl.getBoundingClientRect();

    if (window.innerWidth < 768) {
      el.style.left = "";
      el.style.top = "";
      return;
    }

    el.style.left = `${br.left + bound.left}px`;
    let top = br.top + bound.top - 110;
    if (top < 120) top = br.top + bound.top + bound.height + 12;
    el.style.top = `${top}px`;
  }, [canvas, target, tick]);

  useEffect(() => {
    if (!canvas || !target) return;
    const onAfter = () => bump();
    canvas.on("after:render", onAfter);
    return () => {
      canvas.off("after:render", onAfter);
    };
  }, [canvas, target, bump]);

  const apply = useCallback(
    (fn: (img: FabricImage) => void) => {
      if (!canvas || !target) return;
      fn(target);
      target.setCoords();
      canvas.fire("object:modified", { target });
      canvas.requestRenderAll();
      bump();
    },
    [canvas, target, bump],
  );

  const rotateBy = (delta: number) => {
    apply((img) => {
      const next = (((img.angle ?? 0) + delta) % 360 + 360) % 360;
      img.set({ angle: next });
    });
  };

  const onDelete = () => {
    if (!canvas || !target) return;
    canvas.remove(target);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setTarget(null);
  };

  const totalPages = usePdfEditorStore((s) => s.totalPages);
  const currentPage = usePdfEditorStore((s) => s.currentPage);
  const fabricByPage = usePdfEditorStore((s) => s.fabricByPage);
  const pageOverlaySnapshots = usePdfEditorStore(
    (s) => s.pageOverlaySnapshots,
  );
  const savePageOverlaySnapshot = usePdfEditorStore(
    (s) => s.savePageOverlaySnapshot,
  );
  const showToast = usePdfEditorStore((s) => s.showToast);

  const copyToPages = async (pageNumbers: number[]) => {
    if (!canvas || !target) return;
    const filtered = pageNumbers.filter(
      (p) => p >= 1 && p <= totalPages && p !== currentPage,
    );
    if (filtered.length === 0) {
      showToast("No other pages to copy to.");
      return;
    }
    const serializedJson = serializeFabricObjectForHistory(target);
    const srcW = canvas.getWidth();
    const srcH = canvas.getHeight();

    let copiedLive = 0;
    let copiedSnapshot = 0;

    for (const page of filtered) {
      const liveCanvas = fabricByPage.get(page);
      if (liveCanvas) {
        try {
          const parsed = JSON.parse(serializedJson) as Record<string, unknown>;
          const enlived = await util.enlivenObjects<FabricObject>(
            [parsed],
            {},
          );
          const obj = enlived[0];
          if (!obj) continue;
          const fx = liveCanvas.getWidth() / srcW;
          const fy = liveCanvas.getHeight() / srcH;
          obj.set({
            left: (obj.left ?? 0) * fx,
            top: (obj.top ?? 0) * fy,
            scaleX: (obj.scaleX ?? 1) * fx,
            scaleY: (obj.scaleY ?? 1) * fy,
          });
          const extData = (obj as FabricObject & { data?: { fabricHistoryId?: string } }).data;
          if (extData) extData.fabricHistoryId = undefined;
          markFabricHistoryUser(obj, "image", "Copy image to page");
          obj.setCoords();
          liveCanvas.add(obj);
          liveCanvas.requestRenderAll();
          copiedLive++;
        } catch (err) {
          console.error("[ImagePropertiesPanel] live copy failed", err);
        }
      } else {
        const prev = pageOverlaySnapshots.get(page);
        const objectsCopy = prev
          ? prev.objects.map((o) => ({ ...o }))
          : [];
        const cloneSerialized = JSON.parse(serializedJson) as Record<
          string,
          unknown
        >;
        const cloneData = cloneSerialized.data as
          | { fabricHistoryId?: string }
          | undefined;
        if (cloneData) cloneData.fabricHistoryId = undefined;
        objectsCopy.push(cloneSerialized);
        savePageOverlaySnapshot(page, {
          width: prev?.width ?? srcW,
          height: prev?.height ?? srcH,
          objects: objectsCopy,
        });
        copiedSnapshot++;
      }
    }

    setCopyMenuOpen(false);
    const total = copiedLive + copiedSnapshot;
    showToast(
      total === 1
        ? "Image copied to 1 page"
        : `Image copied to ${total} pages`,
    );
  };

  if (!canvas || !target || activeTool !== "select") {
    return null;
  }

  const opacity = typeof target.opacity === "number" ? target.opacity : 1;
  const flipX = !!target.flipX;
  const flipY = !!target.flipY;
  const otherPagesExist = totalPages > 1;

  return createPortal(
    <div
      ref={toolbarRef}
      className="fixed z-[200] flex max-w-[min(100vw-16px,640px)] flex-wrap items-center gap-2 rounded-lg border border-ring bg-surface-2 px-2.5 py-1.5 text-sm shadow-lg responsive-floating-toolbar"
      role="toolbar"
      aria-label="Image operations"
    >

      <div className="flex items-center gap-1.5 px-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Image
        </span>
      </div>

      <div className="h-4 w-px bg-border" />

      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded border border-ring bg-surface-3 text-muted transition-colors hover:bg-surface-2 hover:text-text"
          title="Rotate Left (90°)"
          onClick={() => rotateBy(-90)}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded border border-ring bg-surface-3 text-muted transition-colors hover:bg-surface-2 hover:text-text"
          title="Rotate Right (90°)"
          onClick={() => rotateBy(90)}
        >
          <RotateCw className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`flex h-8 w-8 items-center justify-center rounded border border-ring transition-colors ${
            flipX
              ? "bg-accent/10 text-accent border-accent/30"
              : "bg-surface-3 text-muted hover:bg-surface-2 hover:text-text"
          }`}
          title="Flip Horizontal"
          onClick={() => apply((img) => img.set({ flipX: !img.flipX }))}
        >
          <FlipHorizontal2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`flex h-8 w-8 items-center justify-center rounded border border-ring transition-colors ${
            flipY
              ? "bg-accent/10 text-accent border-accent/30"
              : "bg-surface-3 text-muted hover:bg-surface-2 hover:text-text"
          }`}
          title="Flip Vertical"
          onClick={() => apply((img) => img.set({ flipY: !img.flipY }))}
        >
          <FlipVertical2 className="h-4 w-4" />
        </button>
      </div>

      <div className="h-4 w-px bg-border" />

      <label className="flex items-center gap-2 px-1">
        <span className="text-[11px] text-muted">Opacity</span>
        <input
          type="range"
          min={0}
          max={100}
          className="h-1.5 w-16 accent-primary"
          value={Math.round(opacity * 100)}
          onChange={(e) => {
            const v = Number(e.target.value) / 100;
            apply((img) => img.set({ opacity: Math.min(1, Math.max(0, v)) }));
          }}
        />
      </label>

      <div className="h-4 w-px bg-border" />

      <div className="relative">
        <button
          type="button"
          className="flex h-8 items-center gap-1 rounded border border-ring bg-surface-3 px-2 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
          title="Copy image to other pages"
          disabled={!otherPagesExist}
          onClick={(e) => {
            e.stopPropagation();
            setCopyMenuOpen((v) => !v);
          }}
        >
          <Copy className="h-4 w-4" />
          <span className="hidden md:inline">Copy</span>
        </button>
        {copyMenuOpen && (
          <CopyToPagesMenu
            currentPage={currentPage}
            totalPages={totalPages}
            onClose={() => setCopyMenuOpen(false)}
            onApply={(pages) => void copyToPages(pages)}
          />
        )}
      </div>

      <button
        type="button"
        onClick={onDelete}
        className="flex h-8 w-8 items-center justify-center rounded border border-destructive/30 text-destructive hover:bg-destructive/10"
        title="Delete Image"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>,
    document.body,
  );
}

function CopyToPagesMenu({
  currentPage,
  totalPages,
  onClose,
  onApply,
}: {
  currentPage: number;
  totalPages: number;
  onClose: () => void;
  onApply: (pages: number[]) => void;
}) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const all = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p !== currentPage,
  );

  const toggle = (p: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(all));
  const clear = () => setSelected(new Set());

  useEffect(() => {
    const close = () => onClose();
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [onClose]);

  return (
    <div
      className="absolute right-0 top-full z-[210] mt-1 w-[220px] rounded-md border border-ring bg-surface p-2 shadow-lg"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Copy to pages
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={selectAll}
            className="rounded px-1.5 py-0.5 text-[10px] font-medium text-accent hover:bg-accent/10"
          >
            All
          </button>
          <button
            type="button"
            onClick={clear}
            className="rounded px-1.5 py-0.5 text-[10px] font-medium text-muted hover:bg-surface-2"
          >
            Clear
          </button>
        </div>
      </div>
      <div className="max-h-[180px] overflow-y-auto pr-0.5">
        {all.length === 0 ? (
          <p className="px-1 py-2 text-[12px] text-placeholder">
            No other pages.
          </p>
        ) : (
          all.map((p) => (
            <label
              key={p}
              className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[12px] text-text hover:bg-surface-2"
            >
              <input
                type="checkbox"
                checked={selected.has(p)}
                onChange={() => toggle(p)}
                className="h-3.5 w-3.5 accent-primary"
              />
              Page {p}
            </label>
          ))
        )}
      </div>
      <button
        type="button"
        disabled={selected.size === 0}
        onClick={() => onApply(Array.from(selected).sort((a, b) => a - b))}
        className="mt-2 w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        Copy to {selected.size || "…"} {selected.size === 1 ? "page" : "pages"}
      </button>
    </div>
  );
}
