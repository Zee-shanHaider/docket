import { X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import {
  formatStampDateLabel,
  renderStampDataUrl,
} from "../lib/renderStamp";

const STAMP_COLORS = [
  "#15803d",
  "#1d4ed8",
  "#dc2626",
  "#9a3412",
  "#7e22ce",
  "#ea580c",
  "#000000",
] as const;

type CreateStampModalProps = {
  open: boolean;
  onClose: () => void;
  /** When true, save the new stamp and immediately enqueue it for insertion. */
  insertImmediately?: boolean;
};

export function CreateStampModal({
  open,
  onClose,
  insertImmediately = true,
}: CreateStampModalProps) {
  const titleId = useId();
  const colorLabelId = useId();

  const addSavedStamp = usePdfEditorStore((s) => s.addSavedStamp);
  const enqueueStampInsert = usePdfEditorStore((s) => s.enqueueStampInsert);
  const setActiveTool = usePdfEditorStore((s) => s.setActiveTool);

  const [subject, setSubject] = useState("");
  const [author, setAuthor] = useState("");
  const [color, setColor] = useState<string>(STAMP_COLORS[0]);
  const [createdAt, setCreatedAt] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!open) return;
    setSubject("");
    setAuthor("");
    setColor(STAMP_COLORS[0]);
    setCreatedAt(new Date());
  }, [open]);

  const dateLabel = useMemo(() => formatStampDateLabel(createdAt), [createdAt]);

  const previewUrl = useMemo(() => {
    if (!open) return "";
    return renderStampDataUrl({
      subject: subject || "Subject",
      author: author || "Author",
      dateLabel,
      color,
    });
  }, [open, subject, author, dateLabel, color]);

  if (!open) return null;

  const handleSave = () => {
    if (!subject.trim()) return;
    const dataUrl = renderStampDataUrl({
      subject: subject.trim(),
      author: author.trim() || "Author",
      dateLabel,
      color,
    });
    const stamp = addSavedStamp({
      subject: subject.trim(),
      author: author.trim() || "Author",
      color,
      dataUrl,
      createdAt: createdAt.toISOString(),
    });
    if (insertImmediately) {
      enqueueStampInsert({
        dataUrl: stamp.dataUrl,
        fileName: `Stamp - ${stamp.subject}`,
      });
      setActiveTool("select");
    }
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[140] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        className="relative z-[141] flex w-full max-w-lg flex-col rounded-lg border border-ring bg-surface shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-ring px-4 py-3">
          <h2 id={titleId} className="text-base font-semibold text-text">
            Create stamp
          </h2>
          <button
            type="button"
            className="rounded p-1 text-muted hover:bg-surface-2"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-muted">Subject</span>
              <input
                type="text"
                className="mt-1 w-full rounded border border-ring bg-surface-2 px-3 py-2 text-sm text-text"
                placeholder="not approved"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                autoFocus
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-muted">Author</span>
              <input
                type="text"
                className="mt-1 w-full rounded border border-ring bg-surface-2 px-3 py-2 text-sm text-text"
                placeholder="Your name"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-muted">
                Date and time
              </span>
              <input
                type="datetime-local"
                className="mt-1 w-full rounded border border-ring bg-surface-2 px-3 py-2 text-sm text-text"
                value={toDateTimeLocalValue(createdAt)}
                onChange={(e) => {
                  const v = e.target.value;
                  const parsed = v ? new Date(v) : new Date();
                  if (!Number.isNaN(parsed.getTime())) setCreatedAt(parsed);
                }}
              />
            </label>
            <div>
              <p
                id={colorLabelId}
                className="text-xs font-medium text-muted"
              >
                Color
              </p>
              <div
                className="mt-2 flex flex-wrap items-center gap-2"
                role="group"
                aria-labelledby={colorLabelId}
              >
                {STAMP_COLORS.map((c) => {
                  const selected = color === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Color ${c}`}
                      aria-pressed={selected}
                      className={`h-7 w-7 shrink-0 rounded-full border-2 border-surface-3 ring-offset-2 ring-offset-surface transition-shadow ${
                        selected ? "ring-2 ring-accent" : "ring-0"
                      }`}
                      style={{ backgroundColor: c }}
                      onClick={() => setColor(c)}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-center rounded border border-dashed border-ring bg-surface-2 p-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Stamp preview"
                className="max-h-32 max-w-full object-contain"
              />
            ) : null}
          </div>

          <button
            type="button"
            disabled={!subject.trim()}
            onClick={handleSave}
            className="w-full rounded bg-accent py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function toDateTimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
