import { useCallback, useEffect, useRef, useState } from "react";
import { IText } from "fabric";
import {
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import { PDFPage } from "./PDFPage";
import { FormFieldFloatingToolbar } from "./FormFieldFloatingToolbar";
import { ShapePropertiesToolbar } from "./ShapePropertiesToolbar";
import { ImagePropertiesPanel } from "./ImagePropertiesPanel";
import { TextEditToolbar } from "./TextEditToolbar";
import { CommentPopover } from "./CommentPopover";

/**
 * Renders all PDF pages in a scrollable vertical list.
 * Synchronization with the store's currentPage is handled via IntersectionObserver on each page.
 */
export function PDFViewer() {
  const pdf = usePdfEditorStore((s) => s.pdf);
  const totalPages = usePdfEditorStore((s) => s.totalPages);
  const setPage = usePdfEditorStore((s) => s.setPage);
  const insertPage = usePdfEditorStore((s) => s.insertPage);
  const deletePage = usePdfEditorStore((s) => s.deletePage);
  const rotatePage = usePdfEditorStore((s) => s.rotatePage);
  const zoomIn = usePdfEditorStore((s) => s.zoomIn);
  const zoomOut = usePdfEditorStore((s) => s.zoomOut);
  const activeTool = usePdfEditorStore((s) => s.activeTool);
  const fabricByPage = usePdfEditorStore((s) => s.fabricByPage);
  const currentPage = usePdfEditorStore((s) => s.currentPage);
  const pendingScrollPage = usePdfEditorStore((s) => s.pendingScrollPage);
  const clearPendingScrollPage = usePdfEditorStore(
    (s) => s.clearPendingScrollPage,
  );

  const measureRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [selectedIText, setSelectedIText] = useState<IText | null>(null);
  const lastViewedPage = useRef(1);

  useEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setContainerWidth(el.getBoundingClientRect().width);
    });
    ro.observe(el);
    setContainerWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf) return;
    // When a specific page is pending (e.g. right after inserting one), don't
    // reset to the top — the pendingScrollPage effect below scrolls there.
    if (usePdfEditorStore.getState().pendingScrollPage != null) return;
    lastViewedPage.current = 1;
    const scrollEl = measureRef.current?.closest(".editor-canvas-bg");
    if (scrollEl instanceof HTMLElement) {
      scrollEl.scrollTop = 0;
    }
  }, [pdf]);

  // Scroll a requested page (e.g. a freshly inserted one) into view once the
  // new document has rendered, then clear the request.
  useEffect(() => {
    if (pendingScrollPage == null) return;
    const target = pendingScrollPage;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(`page-section-${target}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      lastViewedPage.current = target;
      clearPendingScrollPage();
    });
    return () => cancelAnimationFrame(raf);
  }, [pendingScrollPage, clearPendingScrollPage]);

  const handleInView = useCallback(
    (num: number) => {
      if (lastViewedPage.current !== num) {
        lastViewedPage.current = num;
        setPage(num);
      }
    },
    [setPage],
  );

  const handleSelectionIText = useCallback((t: IText | null) => {
    setSelectedIText(t);
  }, []);

  // Get active canvas for toolbars
  const activeCanvas = fabricByPage.get(currentPage) || null;

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-surface-2">
      <div
        ref={measureRef}
        className="pdf-page-align relative flex min-w-0 flex-1 flex-col px-4 pb-64 pt-12"
      >
        <TextEditToolbar canvas={activeCanvas} target={selectedIText} />
        <FormFieldFloatingToolbar
          canvas={activeCanvas}
          activeTool={activeTool}
        />
        <ShapePropertiesToolbar canvas={activeCanvas} activeTool={activeTool} />
        <ImagePropertiesPanel canvas={activeCanvas} activeTool={activeTool} />
        <CommentPopover canvas={activeCanvas} />

        <div className="flex w-full max-w-full flex-col gap-4">
          {/* Insert before first page */}
          <InsertPageDivider onAdd={() => insertPage(0)} />

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
            <div
              key={`page-wrapper-${num}`}
              id={`page-section-${num}`}
              className="scroll-mt-20"
            >
              <PDFPage
                pageNum={num}
                containerWidth={containerWidth}
                onInView={handleInView}
                onSelectionIText={handleSelectionIText}
              />
              <PageActionsBar
                pageNum={num}
                totalPages={totalPages}
                onDelete={() => void deletePage(num)}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onRotateLeft={() => void rotatePage(num, -90)}
                onRotateRight={() => void rotatePage(num, 90)}
                onInsertAfter={() => void insertPage(num)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PageActionsBar({
  pageNum,
  totalPages,
  onDelete,
  onZoomIn,
  onZoomOut,
  onRotateLeft,
  onRotateRight,
  onInsertAfter,
}: {
  pageNum: number;
  totalPages: number;
  onDelete: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onInsertAfter: () => void;
}) {
  const canDelete = totalPages > 1;
  const iconBtn =
    "flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-accent/10 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 transition-colors";

  return (
    <div className="my-2 flex w-full items-center justify-center gap-3">
      <span className="select-none text-base font-semibold text-accent tabular-nums">
        {pageNum}
      </span>
      <div className="flex items-center gap-0.5 rounded-md border border-border bg-surface p-1 shadow-sm">
        <button
          type="button"
          onClick={onDelete}
          disabled={!canDelete}
          title={canDelete ? `Delete page ${pageNum}` : "Cannot delete the only page"}
          className={iconBtn}
        >
          <Trash2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom in"
          className={iconBtn}
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out"
          className={iconBtn}
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRotateLeft}
          title={`Rotate page ${pageNum} left`}
          className={iconBtn}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRotateRight}
          title={`Rotate page ${pageNum} right`}
          className={iconBtn}
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={onInsertAfter}
        title={`Insert a new page after page ${pageNum}`}
        className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-[12px] font-medium text-accent shadow-sm transition-colors hover:border-accent hover:bg-accent/5"
      >
        <Plus className="h-3.5 w-3.5" />
        Insert page here
      </button>
    </div>
  );
}

function InsertPageDivider({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="group relative flex h-8 w-full items-center justify-center">
      <div className="h-px w-full bg-border/40 transition-colors group-hover:bg-accent/30" />
      <button
        onClick={onAdd}
        className="absolute flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-medium text-muted opacity-100 md:opacity-0 shadow-sm transition-all hover:border-accent hover:text-accent md:group-hover:opacity-100"
      >
        <Plus className="h-3 w-3" />
        Insert Page
      </button>
    </div>
  );
}
