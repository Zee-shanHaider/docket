import { IText, Textbox, type Canvas } from "fabric";
import { X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePdfEditorStore } from "../store/pdfEditorStore";

type FindReplaceModalProps = {
  open: boolean;
  onClose: () => void;
};

type Match =
  | {
      kind: "itext";
      page: number;
      objectIdx: number;
      start: number;
      end: number;
    }
  | {
      kind: "link";
      linkId: string;
      start: number;
      end: number;
    };

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isEditableText(obj: unknown): obj is IText {
  // IText (and its subclasses like Textbox) — anything with a `text` string
  // property that we can rewrite.
  return obj instanceof IText || obj instanceof Textbox;
}

export function FindReplaceModal({ open, onClose }: FindReplaceModalProps) {
  const titleId = useId();

  const fabricByPage = usePdfEditorStore((s) => s.fabricByPage);
  const pdfLinks = usePdfEditorStore((s) => s.pdfLinks);
  const updatePdfLink = usePdfEditorStore((s) => s.updatePdfLink);
  const setPage = usePdfEditorStore((s) => s.setPage);
  const showToast = usePdfEditorStore((s) => s.showToast);

  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [includeLinks, setIncludeLinks] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const [, forceTick] = useState(0);
  const bump = () => forceTick((t) => t + 1);

  // Reset position whenever search inputs or scope change.
  useEffect(() => {
    setCurrentIdx(-1);
  }, [find, matchCase, includeLinks, open]);

  const matches = useMemo<Match[]>(() => {
    if (!find) return [];
    const results: Match[] = [];
    const re = new RegExp(escapeRegExp(find), matchCase ? "g" : "gi");

    // IText / Textbox on live canvases (already-edited PDF text + user-added).
    const pages = Array.from(fabricByPage.keys()).sort((a, b) => a - b);
    for (const page of pages) {
      const canvas = fabricByPage.get(page);
      if (!canvas) continue;
      const objects = canvas.getObjects();
      for (let i = 0; i < objects.length; i++) {
        const o = objects[i];
        if (!isEditableText(o)) continue;
        const text = (o as IText).text ?? "";
        if (!text) continue;
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(text)) !== null) {
          results.push({
            kind: "itext",
            page,
            objectIdx: i,
            start: m.index,
            end: m.index + m[0].length,
          });
          if (m[0].length === 0) re.lastIndex++;
        }
      }
    }

    // Link URL/value field.
    if (includeLinks) {
      for (const link of pdfLinks) {
        const value = link.value ?? "";
        if (!value) continue;
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(value)) !== null) {
          results.push({
            kind: "link",
            linkId: link.id,
            start: m.index,
            end: m.index + m[0].length,
          });
          if (m[0].length === 0) re.lastIndex++;
        }
      }
    }

    return results;
  }, [find, matchCase, includeLinks, fabricByPage, pdfLinks]);

  const focusMatch = (idx: number) => {
    const match = matches[idx];
    if (!match) return;
    if (match.kind === "itext") {
      const canvas = fabricByPage.get(match.page);
      if (!canvas) return;
      const obj = canvas.getObjects()[match.objectIdx];
      if (!obj || !isEditableText(obj)) return;
      setPage(match.page);
      // Scroll the target page into view. PDFPage renders pages with id
      // `page-section-{n}` in PDFViewer.
      const el = document.getElementById(`page-section-${match.page}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      canvas.setActiveObject(obj);
      canvas.requestRenderAll();
    }
    setCurrentIdx(idx);
  };

  const handleFind = () => {
    if (!find) return;
    if (matches.length === 0) {
      showToast(`No matches for "${find}"`);
      return;
    }
    const nextIdx = (currentIdx + 1) % matches.length;
    focusMatch(nextIdx);
  };

  const applyOne = (match: Match, replacement: string): boolean => {
    if (match.kind === "itext") {
      const canvas = fabricByPage.get(match.page);
      if (!canvas) return false;
      const obj = canvas.getObjects()[match.objectIdx];
      if (!obj || !isEditableText(obj)) return false;
      const before = (obj as IText).text ?? "";
      const next =
        before.slice(0, match.start) +
        replacement +
        before.slice(match.end);
      obj.set({ text: next });
      obj.setCoords();
      canvas.fire("object:modified", { target: obj });
      canvas.requestRenderAll();
      return true;
    }
    const link = pdfLinks.find((l) => l.id === match.linkId);
    if (!link) return false;
    const before = link.value ?? "";
    const next =
      before.slice(0, match.start) + replacement + before.slice(match.end);
    updatePdfLink(link.id, { value: next });
    return true;
  };

  const handleReplace = () => {
    if (!find) return;
    if (matches.length === 0) {
      showToast(`No matches for "${find}"`);
      return;
    }
    // If no current match selected, fall through to Find behavior.
    if (currentIdx < 0) {
      focusMatch(0);
      return;
    }
    const match = matches[currentIdx];
    if (!match) return;
    if (applyOne(match, replace)) {
      // Force matches to recompute, then move to the next match (which is
      // at the current index in the new list, since we replaced one).
      bump();
      // After replacement, the next match in the freshly-computed list is
      // most likely at `currentIdx` (or `currentIdx - 1` if replacement
      // shortened the array). Defer to allow useMemo to recompute.
      setTimeout(() => {
        const freshLen = matches.length - 1;
        if (freshLen <= 0) {
          setCurrentIdx(-1);
          return;
        }
        focusMatch(currentIdx % freshLen);
      }, 0);
    }
  };

  const handleReplaceAll = () => {
    if (!find) return;
    if (matches.length === 0) {
      showToast(`No matches for "${find}"`);
      return;
    }
    // Group matches per text object so the offsets remain valid as we
    // rewrite. Apply right-to-left within each text so earlier indices
    // don't shift.
    const grouped = new Map<
      string,
      { canvas?: Canvas; obj?: unknown; linkId?: string; ms: Match[] }
    >();
    for (const m of matches) {
      const key =
        m.kind === "itext" ? `t:${m.page}:${m.objectIdx}` : `l:${m.linkId}`;
      const entry = grouped.get(key) ?? { ms: [] };
      entry.ms.push(m);
      grouped.set(key, entry);
    }

    let replaced = 0;
    for (const [, group] of grouped) {
      const sorted = [...group.ms].sort((a, b) => b.start - a.start);
      for (const m of sorted) {
        if (applyOne(m, replace)) replaced++;
      }
    }
    bump();
    setCurrentIdx(-1);
    showToast(
      `Replaced ${replaced} ${replaced === 1 ? "occurrence" : "occurrences"}`,
    );
  };

  if (!open) return null;

  const countLabel =
    find.length === 0
      ? ""
      : matches.length === 0
        ? "No matches"
        : `${currentIdx < 0 ? 0 : currentIdx + 1} / ${matches.length}`;

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-start justify-center p-4 pt-24">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        className="relative z-[151] w-full max-w-lg rounded-lg border border-ring bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-ring px-4 py-3">
          <h2 id={titleId} className="text-sm font-semibold text-text">
            Find & Replace
          </h2>
          <button
            type="button"
            className="rounded p-1 text-muted hover:bg-surface-2"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Find"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleFind();
                }
              }}
              className="rounded border border-ring bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-placeholder"
              autoFocus
            />
            <input
              type="text"
              placeholder="Replace"
              value={replace}
              onChange={(e) => setReplace(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleReplace();
                }
              }}
              className="rounded border border-ring bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-placeholder"
            />
          </div>

          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-text">
              <input
                type="checkbox"
                checked={matchCase}
                onChange={(e) => setMatchCase(e.target.checked)}
                className="rounded border-ring bg-surface-3"
              />
              Match case
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-text">
              <input
                type="checkbox"
                checked={includeLinks}
                onChange={(e) => setIncludeLinks(e.target.checked)}
                className="rounded border-ring bg-surface-3"
              />
              Include links
            </label>
            <span className="ml-auto text-xs text-muted">{countLabel}</span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleFind}
              disabled={!find}
              className="rounded border border-accent/40 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Find
            </button>
            <button
              type="button"
              onClick={handleReplace}
              disabled={!find}
              className="rounded border border-accent/40 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={handleReplaceAll}
              disabled={!find}
              className="rounded bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Replace all
            </button>
          </div>

          <p className="pt-1 text-[11px] text-placeholder">
            Searches text you've added or edited on each page. Native PDF
            text you haven't yet touched is not included.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
