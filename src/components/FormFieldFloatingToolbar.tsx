import { Canvas, type FabricObject } from "fabric";
import { ALargeSmall, Copy, Trash2, Type, TypeOutline, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  getFormFieldId,
  isFormFieldObject,
  refreshFabricFormField,
} from "../lib/fabricFormField";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import type { EditorTool } from "../types/editorTools";
import type { FormFieldMeta } from "../types/formFields";

const FONT_SIZES = [10, 11, 12, 13, 14, 16, 18, 20, 24] as const;

const BORDER_PRESETS = [
  "#dc2626",
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#111827",
];

const TEXT_PRESETS = [
  "#111827",
  "#dc2626",
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
];

type FormFieldFloatingToolbarProps = {
  canvas: Canvas | null;
  activeTool: EditorTool;
};

type SubKey = "general" | "border" | "text" | "size";

export function FormFieldFloatingToolbar({
  canvas,
  activeTool,
}: FormFieldFloatingToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<FabricObject | null>(null);
  const [tick, setTick] = useState(0);
  const [openSub, setOpenSub] = useState<SubKey | null>(null);

  const formFields = usePdfEditorStore((s) => s.formFields);
  const addFormField = usePdfEditorStore((s) => s.addFormField);
  const updateFormField = usePdfEditorStore((s) => s.updateFormField);
  const removeFormField = usePdfEditorStore((s) => s.removeFormField);
  const setSelectedFormFieldId = usePdfEditorStore(
    (s) => s.setSelectedFormFieldId,
  );

  const bump = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!canvas || activeTool !== "select") return;
    const sync = () => {
      const o = canvas.getActiveObject();
      setTarget(o && isFormFieldObject(o) ? o : null);
      setOpenSub(null);
    };
    const onCleared = () => {
      setTarget(null);
      setOpenSub(null);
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
  }, [canvas, activeTool]);

  useLayoutEffect(() => {
    if (!canvas || !target || !toolbarRef.current) return;
    const el = toolbarRef.current;
    const place = () => {
      const bound = target.getBoundingRect();
      const br = canvas.upperCanvasEl.getBoundingClientRect();

      const elWidth = el.offsetWidth || 280;
      const margin = 12;

      if (window.innerWidth < 768) {
        el.style.left = "";
        el.style.top = "";
        return;
      }

      let top = br.top + bound.top - 50;
      if (top < 120) top = br.top + bound.top + bound.height + 12;

      let left = br.left + bound.left + bound.width / 2 - elWidth / 2;
      if (left < margin) left = margin;
      if (left + elWidth > window.innerWidth - margin) {
        left = window.innerWidth - elWidth - margin;
      }

      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    };
    place();
    const raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, [canvas, target, tick]);

  useEffect(() => {
    if (!canvas || !target) return;
    const onAfter = () => bump();
    canvas.on("after:render", onAfter);
    return () => {
      canvas.off("after:render", onAfter);
    };
  }, [canvas, target, bump]);

  const fieldId = target ? getFormFieldId(target) : null;
  const meta = fieldId ? formFields.find((f) => f.id === fieldId) : undefined;

  const onPatch = useCallback(
    (patch: Parameters<typeof updateFormField>[1]) => {
      if (!fieldId || !meta) return;
      updateFormField(fieldId, patch);
      if (canvas) {
        refreshFabricFormField(canvas, { ...meta, ...patch } as FormFieldMeta);
      }
      bump();
    },
    [fieldId, meta, canvas, updateFormField, bump],
  );

  const onDelete = useCallback(() => {
    if (!canvas || !fieldId) return;
    removeFormField(fieldId);
    setSelectedFormFieldId(null);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setTarget(null);
  }, [canvas, fieldId, removeFormField, setSelectedFormFieldId]);

  const onDuplicate = useCallback(() => {
    if (!canvas || !meta) return;
    // Offset the clone slightly so it doesn't overlap the original.
    const offsetX = 0.02;
    const offsetY = 0.02;
    const newMeta = addFormField({
      page: meta.page,
      type: meta.type,
      name: meta.name ? `${meta.name}_copy` : "",
      position: {
        x: Math.min(0.98, meta.position.x + offsetX),
        y: Math.min(0.98, meta.position.y + offsetY),
      },
      size: { ...meta.size },
      options: [...meta.options],
      required: meta.required,
      placeholder: meta.placeholder,
      radioGroupName: meta.radioGroupName,
      radioOptionId: meta.radioOptionId,
      buttonLabel: meta.buttonLabel,
      borderColor: meta.borderColor,
      textColor: meta.textColor,
      fontSize: meta.fontSize,
    });
    // Refresh canvas: add the new field
    import("../lib/fabricFormField").then(({ createFabricFormField }) => {
      const g = createFabricFormField(
        newMeta,
        canvas.getWidth(),
        canvas.getHeight(),
      );
      g.set({
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
      });
      g.setCoords();
      canvas.add(g);
      canvas.bringObjectToFront(g);
      canvas.setActiveObject(g);
      canvas.requestRenderAll();
      setSelectedFormFieldId(newMeta.id);
    });
    setOpenSub(null);
  }, [canvas, meta, addFormField, setSelectedFormFieldId]);

  if (!target || !canvas || activeTool !== "select" || !meta) {
    return null;
  }

  const toggle = (k: SubKey) => setOpenSub((cur) => (cur === k ? null : k));

  const iconBtn =
    "flex h-8 w-8 items-center justify-center rounded border border-ring bg-surface-3 text-muted transition-colors hover:bg-surface-2 hover:text-text";
  const iconBtnActive = "ring-1 ring-accent text-text";

  return createPortal(
    <div
      ref={toolbarRef}
      className="fixed z-[200] flex items-center gap-1 rounded-lg border border-ring bg-surface-2 px-2 py-1.5 text-sm shadow-lg responsive-floating-toolbar"
      role="toolbar"
      aria-label="Form field"
      onClick={(e) => e.stopPropagation()}
    >
      {/* General settings (name, required, placeholder, type-specific) */}
      <div className="relative">
        <button
          type="button"
          title="Field settings"
          onClick={() => toggle("general")}
          className={`${iconBtn} ${openSub === "general" ? iconBtnActive : ""}`}
        >
          <Type className="h-4 w-4" />
        </button>
        {openSub === "general" && (
          <SubPanel onClose={() => setOpenSub(null)} width={260}>
            <GeneralSettings meta={meta} onPatch={onPatch} />
          </SubPanel>
        )}
      </div>

      {/* Border color */}
      <div className="relative">
        <button
          type="button"
          title="Border color"
          onClick={() => toggle("border")}
          className={`${iconBtn} ${openSub === "border" ? iconBtnActive : ""}`}
        >
          <span
            className="h-4 w-4 rounded-sm border-2"
            style={{ borderColor: meta.borderColor, background: "transparent" }}
          />
        </button>
        {openSub === "border" && (
          <SubPanel onClose={() => setOpenSub(null)}>
            <div className="mb-1 text-[11px] font-medium text-muted">
              Border color
            </div>
            <ColorRow
              value={meta.borderColor}
              presets={BORDER_PRESETS}
              onChange={(c) => onPatch({ borderColor: c })}
            />
          </SubPanel>
        )}
      </div>

      {/* Text color */}
      <div className="relative">
        <button
          type="button"
          title="Text color"
          onClick={() => toggle("text")}
          className={`${iconBtn} ${openSub === "text" ? iconBtnActive : ""}`}
        >
          <div className="relative flex h-4 w-4 items-end justify-center">
            <TypeOutline className="h-3.5 w-3.5" />
            <span
              className="absolute -bottom-0.5 left-0 h-1 w-full rounded-sm"
              style={{ background: meta.textColor }}
            />
          </div>
        </button>
        {openSub === "text" && (
          <SubPanel onClose={() => setOpenSub(null)}>
            <div className="mb-1 text-[11px] font-medium text-muted">
              Text color
            </div>
            <ColorRow
              value={meta.textColor}
              presets={TEXT_PRESETS}
              onChange={(c) => onPatch({ textColor: c })}
            />
          </SubPanel>
        )}
      </div>

      {/* Font size */}
      <div className="relative">
        <button
          type="button"
          title="Font size"
          onClick={() => toggle("size")}
          className={`${iconBtn} ${openSub === "size" ? iconBtnActive : ""}`}
        >
          <ALargeSmall className="h-4 w-4" />
        </button>
        {openSub === "size" && (
          <SubPanel onClose={() => setOpenSub(null)} width={180}>
            <label className="flex items-center gap-2">
              <span className="text-[11px] text-muted">Font size</span>
              <select
                value={meta.fontSize}
                onChange={(e) =>
                  onPatch({ fontSize: Number(e.target.value) })
                }
                className="flex-1 rounded border border-ring bg-surface-3 px-1 py-1 text-xs text-text"
              >
                {FONT_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}px
                  </option>
                ))}
              </select>
            </label>
          </SubPanel>
        )}
      </div>

      <div className="mx-0.5 h-4 w-px bg-border" />

      <button
        type="button"
        onClick={onDuplicate}
        title="Duplicate"
        className={iconBtn}
      >
        <Copy className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onDelete}
        title="Delete field"
        className="flex h-8 w-8 items-center justify-center rounded border border-destructive/30 text-destructive hover:bg-destructive/10"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>,
    document.body,
  );
}

function ColorRow({
  value,
  presets,
  onChange,
}: {
  value: string;
  presets: string[];
  onChange: (c: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {presets.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          className={`h-5 w-5 rounded-full border border-border shadow-sm transition-transform hover:scale-110 ${
            value === c ? "ring-1 ring-accent ring-offset-1" : ""
          }`}
          style={{ background: c }}
          onClick={() => onChange(c)}
        />
      ))}
      <input
        type="color"
        className="h-6 w-6 cursor-pointer rounded-full border border-border bg-surface-3 p-0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function GeneralSettings({
  meta,
  onPatch,
}: {
  meta: FormFieldMeta;
  onPatch: (patch: Partial<FormFieldMeta>) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">Name</span>
        <input
          type="text"
          value={meta.name}
          onChange={(e) => onPatch({ name: e.target.value })}
          className="rounded border border-ring bg-surface-3 px-1.5 py-1 text-xs text-text"
        />
      </label>

      <label className="flex items-center gap-1.5">
        <input
          type="checkbox"
          checked={meta.required}
          onChange={(e) => onPatch({ required: e.target.checked })}
          className="rounded border-ring bg-surface-3"
        />
        <span className="text-xs text-muted">Required</span>
      </label>

      {(meta.type === "text" || meta.type === "dropdown") && (
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">
            Placeholder
          </span>
          <input
            type="text"
            value={meta.placeholder}
            onChange={(e) => onPatch({ placeholder: e.target.value })}
            className="rounded border border-ring bg-surface-3 px-1.5 py-1 text-xs text-text"
          />
        </label>
      )}

      {meta.type === "dropdown" && (
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">
            Dropdown options
          </span>
          <div className="flex flex-col gap-1">
            {meta.options.map((opt, i) => (
              <div key={i} className="flex gap-1">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const next = [...meta.options];
                    next[i] = e.target.value;
                    onPatch({ options: next });
                  }}
                  className="min-w-0 flex-1 rounded border border-ring bg-surface-3 px-1.5 py-1 text-xs text-text"
                />
                <button
                  type="button"
                  disabled={meta.options.length < 2}
                  onClick={() =>
                    onPatch({
                      options: meta.options.filter((_, j) => j !== i),
                    })
                  }
                  className="flex shrink-0 items-center justify-center rounded bg-destructive/10 px-1.5 py-1 text-destructive disabled:opacity-30"
                >
                  <X className="h-3 w-3" strokeWidth={2} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onPatch({
                  options: [
                    ...meta.options,
                    `Option ${meta.options.length + 1}`,
                  ],
                })
              }
              className="rounded border border-accent/20 bg-accent/5 py-1 text-[11px] font-medium text-accent hover:bg-accent/10"
            >
              + Add option
            </button>
          </div>
        </div>
      )}

      {meta.type === "radio" && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">Group</span>
            <input
              type="text"
              value={meta.radioGroupName}
              onChange={(e) => onPatch({ radioGroupName: e.target.value })}
              className="rounded border border-ring bg-surface-3 px-1.5 py-1 text-xs text-text"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">
              Option ID
            </span>
            <input
              type="text"
              value={meta.radioOptionId}
              onChange={(e) => onPatch({ radioOptionId: e.target.value })}
              className="rounded border border-ring bg-surface-3 px-1.5 py-1 text-xs text-text"
            />
          </label>
        </>
      )}

      {meta.type === "button" && (
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">Label</span>
          <input
            type="text"
            value={meta.buttonLabel}
            onChange={(e) => onPatch({ buttonLabel: e.target.value })}
            className="rounded border border-ring bg-surface-3 px-1.5 py-1 text-xs text-text"
          />
        </label>
      )}
    </div>
  );
}

function SubPanel({
  onClose,
  width = 220,
  children,
}: {
  onClose: () => void;
  width?: number;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const handler = () => onClose();
    window.addEventListener("click", handler);
    return () => window.removeEventListener("click", handler);
  }, [onClose]);

  return (
    <div
      className="absolute left-0 top-full z-[210] mt-1 rounded-md border border-ring bg-surface p-2 shadow-lg"
      style={{ minWidth: width }}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}
