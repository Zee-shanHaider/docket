import { Canvas, IText } from "fabric";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Copy, Link, Move, Redo2, Trash2, Undo2 } from "lucide-react";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import { createFabricPdfLink } from "../lib/fabricPdfLink";

const FONT_CHOICES = [
  "Inter",
  "Roboto",
  "Open Sans",
  "Lato",
  "Montserrat",
  "Poppins",
  "Playfair Display",
  "Lora",
  "Merriweather",
  "Helvetica",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Verdana",
  "sans-serif",
  "serif",
  "monospace",
] as const;

type TextEditToolbarProps = {
  canvas: Canvas | null;
  target: IText | null;
};

function colorToHex(input: string | undefined): string {
  if (!input || input === "transparent") return "#111827";
  if (input.startsWith("#") && (input.length === 4 || input.length === 7)) {
    return input;
  }
  const m = input.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    const r = Number(m[1]).toString(16).padStart(2, "0");
    const g = Number(m[2]).toString(16).padStart(2, "0");
    const b = Number(m[3]).toString(16).padStart(2, "0");
    return `#${r}${g}${b}`;
  }
  return "#111827";
}

/**
 * Floating formatting bar for the selected Fabric IText (Fabric v7 events / object API).
 * Position is applied imperatively to avoid setState-in-effect; `fabricTick` forces re-read of object props after Fabric changes.
 */
export function TextEditToolbar({ canvas, target }: TextEditToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [fabricTick, setFabricTick] = useState(0);

  const currentPage = usePdfEditorStore((s) => s.currentPage);
  const setActiveTool = usePdfEditorStore((s) => s.setActiveTool);
  const addPdfLink = usePdfEditorStore((s) => s.addPdfLink);
  const setSelectedPdfLinkId = usePdfEditorStore((s) => s.setSelectedPdfLinkId);
  const undoLast = usePdfEditorStore((s) => s.undoLast);
  const redoLast = usePdfEditorStore((s) => s.redoLast);
  const hasUndo = usePdfEditorStore((s) => s.history.length > 0);
  const hasRedo = usePdfEditorStore((s) => s.redoStack.length > 0);

  const bump = useCallback(() => {
    setFabricTick((t) => t + 1);
  }, []);

  useLayoutEffect(() => {
    if (!canvas || !target || !toolbarRef.current) return;
    const el = toolbarRef.current;
    const place = () => {
      const bound = target.getBoundingRect();
      const br = canvas.upperCanvasEl.getBoundingClientRect();

      if (window.innerWidth < 768) {
        el.style.left = "";
        el.style.top = "";
        return;
      }

      // Position it higher (110px above instead of 80px)
      let top = br.top + bound.top - 110;
      if (top < 120) top = br.top + bound.top + bound.height + 12; // flip to bottom if too close to header/toolbar

      // Center horizontally relative to object, but keep within viewport
      const elWidth = el.offsetWidth || 340;
      let left = br.left + bound.left + bound.width / 2 - elWidth / 2;

      // Boundary checks
      const margin = 12;
      if (left < margin) left = margin;
      if (left + elWidth > window.innerWidth - margin) {
        left = window.innerWidth - elWidth - margin;
      }

      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    };
    place();
    // Small delay to ensure offsetWidth is accurate
    const raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, [canvas, target, fabricTick]);

  useEffect(() => {
    if (!canvas || !target) return;
    const onCanvas = () => bump();
    canvas.on("after:render", onCanvas);
    canvas.on("object:modified", onCanvas);
    target.on("changed", onCanvas);
    target.on("editing:entered", onCanvas);
    target.on("editing:exited", onCanvas);
    return () => {
      canvas.off("after:render", onCanvas);
      canvas.off("object:modified", onCanvas);
      target.off("changed", onCanvas);
      target.off("editing:entered", onCanvas);
      target.off("editing:exited", onCanvas);
    };
  }, [canvas, target, bump]);

  const apply = useCallback(
    (
      patch: Partial<{
        fontFamily: string;
        fontSize: number;
        fontWeight: string;
        fontStyle: string;
        fill: string;
      }>,
    ) => {
      if (!canvas || !target) return;
      target.set(patch);
      target.setCoords();
      canvas.requestRenderAll();
      canvas.fire("object:modified", { target });
      bump();
    },
    [canvas, target, bump],
  );

  const onDelete = () => {
    if (!canvas || !target) return;
    canvas.remove(target);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
  };

  const onDuplicate = async () => {
    if (!canvas || !target) return;
    const cloned = await target.clone();
    cloned.set({
      left: (target.left ?? 0) + 20,
      top: (target.top ?? 0) + 20,
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.requestRenderAll();
  };

  const onAddLink = () => {
    if (!canvas || !target) return;
    const br = target.getBoundingRect();
    const canvasW = canvas.width || 1;
    const canvasH = canvas.height || 1;

    const entry = addPdfLink({
      page: currentPage,
      position: { x: br.left / canvasW, y: br.top / canvasH },
      size: { w: br.width / canvasW, h: br.height / canvasH },
    });

    const linkRect = createFabricPdfLink(entry, canvasW, canvasH, true);
    canvas.add(linkRect);
    canvas.setActiveObject(linkRect);

    setActiveTool("links");
    setSelectedPdfLinkId(entry.id);
    canvas.requestRenderAll();
  };

  if (!target || !canvas) {
    return null;
  }

  const fontFamily = (target.fontFamily as string) || "sans-serif";
  const fontSize = target.fontSize ?? 24;
  const bold = target.fontWeight === "bold" || target.fontWeight === "700";
  const italic = target.fontStyle === "italic";
  const color = colorToHex(target.fill as string);

  return createPortal(
    <div
      ref={toolbarRef}
      className="fixed z-[200] flex w-max max-w-[calc(100vw-16px)] flex-nowrap items-center gap-1.5 overflow-x-auto rounded-md border border-ring bg-surface px-2 py-1.5 text-[12px] shadow-lg scrollbar-hide responsive-floating-toolbar *:shrink-0"
      role="toolbar"
      aria-label="Text formatting"
    >
      <select
        aria-label="Font"
        className="h-7 min-w-[110px] max-w-[160px] rounded border border-ring bg-surface-3 px-1.5 text-[12px] text-text"
        value={fontFamily}
        onChange={(e) => {
          apply({ fontFamily: e.target.value });
        }}
      >
        {!FONT_CHOICES.includes(
          fontFamily as (typeof FONT_CHOICES)[number],
        ) ? (
          <option value={fontFamily}>{fontFamily}</option>
        ) : null}
        {FONT_CHOICES.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <input
        type="number"
        min={4}
        max={400}
        aria-label="Font size"
        className="h-7 w-12 rounded border border-ring bg-surface-3 px-1.5 text-[12px] text-text"
        value={Math.round(fontSize)}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (!Number.isFinite(n)) return;
          apply({ fontSize: n });
        }}
      />
      <div className="mx-0.5 h-5 w-px bg-border" />
      <button
        type="button"
        className={`flex h-7 w-7 items-center justify-center rounded border text-[13px] transition-colors ${bold ? "border-accent/50 bg-accent/10 text-accent" : "border-ring bg-surface-3 text-muted hover:bg-surface-2"}`}
        aria-pressed={bold}
        title="Bold"
        onClick={() => {
          apply({ fontWeight: bold ? "normal" : "bold" });
        }}
      >
        <span className="font-bold">B</span>
      </button>
      <button
        type="button"
        className={`flex h-7 w-7 items-center justify-center rounded border text-[13px] transition-colors ${italic ? "border-accent/50 bg-accent/10 text-accent" : "border-ring bg-surface-3 text-muted hover:bg-surface-2"}`}
        aria-pressed={italic}
        title="Italic"
        onClick={() => {
          apply({ fontStyle: italic ? "normal" : "italic" });
        }}
      >
        <span className="italic">I</span>
      </button>
      <input
        type="color"
        aria-label="Color"
        className="h-7 w-7 cursor-pointer rounded border border-ring bg-surface-3 p-0"
        value={color}
        onChange={(e) => {
          apply({ fill: e.target.value });
        }}
      />
      <div className="mx-0.5 h-5 w-px bg-border" />
      <button
        type="button"
        onClick={() => undoLast()}
        disabled={!hasUndo}
        className="flex h-7 w-7 items-center justify-center rounded border border-ring bg-surface-3 text-muted transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
        title="Undo (Ctrl+Z)"
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => void redoLast()}
        disabled={!hasRedo}
        className="flex h-7 w-7 items-center justify-center rounded border border-ring bg-surface-3 text-muted transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
        title="Redo (Ctrl+Y)"
      >
        <Redo2 className="h-4 w-4" />
      </button>
      <div className="mx-0.5 h-5 w-px bg-border" />
      <button
        type="button"
        onClick={() => {
          if (target.isEditing) target.exitEditing();
          canvas.setActiveObject(target);
          canvas.requestRenderAll();
          bump();
        }}
        className="flex h-7 w-7 items-center justify-center rounded border border-accent/40 bg-accent/10 text-accent hover:bg-accent/15"
        title="Move"
      >
        <Move className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        className="flex h-7 w-7 items-center justify-center rounded border border-ring bg-surface-3 text-muted hover:bg-surface-2"
        title="Duplicate"
      >
        <Copy className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onAddLink}
        className="flex h-7 w-7 items-center justify-center rounded border border-ring bg-surface-3 text-muted hover:bg-surface-2"
        title="Add link"
      >
        <Link className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="flex h-7 w-7 items-center justify-center rounded border border-destructive/30 text-destructive hover:bg-destructive/10"
        title="Delete"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>,
    document.body,
  );
}
