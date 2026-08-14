import { createPortal } from "react-dom";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  Highlighter,
  Image,
  Link2,
  ListChecks,
  MousePointer2,
  Pen,
  Pencil,
  Plus,
  Search,
  Shapes,
  Type,
  Trash2,
  Redo2,
  Undo2,
  Upload as UploadIcon,
  ZoomIn,
  ZoomOut,
  Menu,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { isLikelyPdfBytes } from "../lib/isLikelyPdfBytes";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import { CreateSignatureModal } from "./CreateSignatureModal";
import { CreateStampModal } from "./CreateStampModal";
import { FindReplaceModal } from "./FindReplaceModal";
import { UndoHistoryDialog } from "./UndoHistoryDialog";
import { Navbar } from "./Navbar";
import type {
  AnnotateVariant,
  FormFieldVariant,
  ShapeVariant,
} from "../types/editorTools";

const SHAPE_OPTIONS: { id: ShapeVariant; label: string }[] = [
  { id: "rectangle", label: "Rectangle" },
  { id: "circle", label: "Circle" },
  { id: "line", label: "Line" },
  { id: "arrow", label: "Arrow" },
];

const FREEHAND_HIGHLIGHT_PRESETS = [
  "rgba(255, 235, 59, 0.45)", // yellow (default)
  "rgba(34, 197, 94, 0.45)",  // green
  "rgba(59, 130, 246, 0.45)", // blue
  "rgba(244, 114, 182, 0.45)",// pink
  "rgba(239, 68, 68, 0.45)",  // red
];

const ANNOTATE_SECTIONS: {
  section: string;
  items: { id: AnnotateVariant; label: string }[];
}[] = [
  {
    section: "Text",
    items: [
      { id: "highlight", label: "Highlight" },
      { id: "underline", label: "Underline" },
      { id: "strike", label: "Strike out" },
    ],
  },
  {
    section: "Freehand",
    items: [{ id: "freehand-highlight", label: "Highlight" }],
  },
  {
    section: "Other",
    items: [{ id: "comment", label: "Comment" }],
  },
];

const SYMBOL_OPTIONS: { id: string; label: string; text: string }[] = [
  { id: "check", label: "✓  Check mark", text: "✓" },
  { id: "cross", label: "✗  Cross", text: "✗" },
  { id: "dot", label: "•  Dot", text: "•" },
  { id: "initials", label: "IA  Initials", text: "IA" },
];

const FORM_OPTIONS: { id: FormFieldVariant; label: string }[] = [
  { id: "text", label: "Text Field" },
  { id: "checkbox", label: "Checkbox" },
  { id: "radio", label: "Radio Button" },
  { id: "dropdown", label: "Dropdown" },
  { id: "button", label: "Button" },
];

type EditorShellProps = {
  children: ReactNode;
};

/* ── Sidebar sub-option button ── */
function SubOptionBtn({
  selected,
  label,
  onClick,
}: {
  selected?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-md px-3 py-2.5 md:py-1.5 text-left text-[13px] md:text-[12px] transition-colors ${
        selected
          ? "bg-accent/10 text-accent"
          : "text-muted hover:bg-surface-2 hover:text-text"
      }`}
    >
      {label}
    </button>
  );
}

/* ── Toolbar icon button ── */
function TbBtn({
  children,
  onClick,
  disabled,
  title,
  active,
  className = "",
}: {
  children: ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  title?: string;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`flex h-10 min-w-[40px] md:h-[30px] md:min-w-[30px] shrink-0 items-center justify-center gap-1.5 rounded-md border-none px-2 md:px-2.5 text-[13px] md:text-[12px] font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "bg-accent/10 text-accent"
          : "bg-transparent text-muted hover:bg-surface-2 hover:text-text"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function EditorShell({ children }: EditorShellProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const pdfFileName = usePdfEditorStore((s) => s.pdfFileName);
  const currentPage = usePdfEditorStore((s) => s.currentPage);
  const totalPages = usePdfEditorStore((s) => s.totalPages);
  const zoomLevel = usePdfEditorStore((s) => s.zoomLevel);
  const loadFile = usePdfEditorStore((s) => s.loadFile);
  const zoomIn = usePdfEditorStore((s) => s.zoomIn);
  const zoomOut = usePdfEditorStore((s) => s.zoomOut);
  const activeTool = usePdfEditorStore((s) => s.activeTool);
  const setActiveTool = usePdfEditorStore((s) => s.setActiveTool);
  const shapeVariant = usePdfEditorStore((s) => s.shapeVariant);
  const setShapeVariant = usePdfEditorStore((s) => s.setShapeVariant);
  const annotateVariant = usePdfEditorStore((s) => s.annotateVariant);
  const setAnnotateVariant = usePdfEditorStore((s) => s.setAnnotateVariant);
  const freehandHighlightColor = usePdfEditorStore(
    (s) => s.freehandHighlightColor,
  );
  const setFreehandHighlightColor = usePdfEditorStore(
    (s) => s.setFreehandHighlightColor,
  );
  const deleteImageMode = usePdfEditorStore((s) => s.deleteImageMode);
  const setDeleteImageMode = usePdfEditorStore((s) => s.setDeleteImageMode);
  const enqueueImageInsert = usePdfEditorStore((s) => s.enqueueImageInsert);
  const savedStamps = usePdfEditorStore((s) => s.savedStamps);
  const removeSavedStamp = usePdfEditorStore((s) => s.removeSavedStamp);
  const enqueueStampInsert = usePdfEditorStore((s) => s.enqueueStampInsert);
  const enqueueTextInsert = usePdfEditorStore((s) => s.enqueueTextInsert);
  const fabricByPage = usePdfEditorStore((s) => s.fabricByPage);
  const pdfSourceBytes = usePdfEditorStore((s) => s.pdfSourceBytes);
  const formFields = usePdfEditorStore((s) => s.formFields);
  const pdfLinks = usePdfEditorStore((s) => s.pdfLinks);
  const formFieldVariant = usePdfEditorStore((s) => s.formFieldVariant);
  const setFormFieldVariant = usePdfEditorStore((s) => s.setFormFieldVariant);
  const history = usePdfEditorStore((s) => s.history);
  const redoStack = usePdfEditorStore((s) => s.redoStack);
  const undoLast = usePdfEditorStore((s) => s.undoLast);
  const redoLast = usePdfEditorStore((s) => s.redoLast);
  const pageOverlaySnapshots = usePdfEditorStore((s) => s.pageOverlaySnapshots);
  const pdfNativeTextByPage = usePdfEditorStore((s) => s.pdfNativeTextByPage);
  const setExportResult = usePdfEditorStore((s) => s.setExportResult);
  const setCurrentView = usePdfEditorStore((s) => s.setCurrentView);
  const setIsExporting = usePdfEditorStore((s) => s.setIsExporting);
  const showToast = usePdfEditorStore((s) => s.showToast);
  const setPage = usePdfEditorStore((s) => s.setPage);
  const insertPage = usePdfEditorStore((s) => s.insertPage);
  const deletePage = usePdfEditorStore((s) => s.deletePage);
  const maskedRegions = usePdfEditorStore((s) => s.maskedRegions);

  const [signModalOpen, setSignModalOpen] = useState(false);
  const [stampModalOpen, setStampModalOpen] = useState(false);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [undoHistoryOpen, setUndoHistoryOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  // Hover-intent for the toolbar dropdowns. The toolbar is horizontally
  // scrollable (overflow clips vertical content), so the menus are rendered in
  // a portal and opened on hover via these handlers instead of CSS group-hover.
  const dropdownCloseTimer = useRef<number | null>(null);
  const cancelDropdownClose = () => {
    if (dropdownCloseTimer.current !== null) {
      clearTimeout(dropdownCloseTimer.current);
      dropdownCloseTimer.current = null;
    }
  };
  const openDropdownOnHover = (name: string) => {
    cancelDropdownClose();
    // Only on devices that actually hover (desktop), so touch isn't affected.
    if (window.matchMedia("(hover: hover)").matches) {
      setActiveDropdown(name);
    }
  };
  const scheduleDropdownClose = () => {
    cancelDropdownClose();
    dropdownCloseTimer.current = window.setTimeout(
      () => setActiveDropdown(null),
      120,
    );
  };

  const shapesBtnRef = useRef<HTMLDivElement>(null);
  const annotateBtnRef = useRef<HTMLDivElement>(null);
  const formsBtnRef = useRef<HTMLDivElement>(null);
  const imagesBtnRef = useRef<HTMLDivElement>(null);
  const toolbarScrollRef = useRef<HTMLDivElement>(null);
  const [toolbarScrollPos, setToolbarScrollPos] = useState<"start" | "middle" | "end">("start");

  useEffect(() => {
    const el = toolbarScrollRef.current;
    if (!el) return;
    const update = () => {
      const atStart = el.scrollLeft <= 4;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      if (atStart) setToolbarScrollPos("start");
      else if (atEnd) setToolbarScrollPos("end");
      else setToolbarScrollPos("middle");
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  const insertSavedStamp = (stampId: string) => {
    const stamp = savedStamps.find((s) => s.id === stampId);
    if (!stamp) return;
    enqueueStampInsert({
      dataUrl: stamp.dataUrl,
      fileName: `Stamp - ${stamp.subject}`,
    });
    setActiveTool("select");
    setActiveDropdown(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && deleteImageMode) {
        setDeleteImageMode(false);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      // Ctrl/Cmd+F → open Find & Replace
      if (e.key === "f") {
        e.preventDefault();
        setFindReplaceOpen(true);
        return;
      }
      // Ctrl/Cmd+Shift+Z and Ctrl+Y → redo
      if ((e.key === "z" && e.shiftKey) || e.key === "y") {
        e.preventDefault();
        void redoLast();
        return;
      }
      if (e.key === "z") {
        e.preventDefault();
        undoLast();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const handleGlobalClick = () => setActiveDropdown(null);
    window.addEventListener("click", handleGlobalClick);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("click", handleGlobalClick);
    };
  }, [undoLast, redoLast, deleteImageMode, setDeleteImageMode]);

  const hasHistory = history.length > 0;
  const hasRedo = redoStack.length > 0;

  const handleExport = () => {
    if (!pdfSourceBytes || totalPages < 1) return;
    if (!isLikelyPdfBytes(pdfSourceBytes)) {
      showToast(
        "The PDF file data is missing or invalid. Try opening the file again.",
      );
      return;
    }
    void (async () => {
      setIsExporting(true);
      try {
        const { runFullPdfExport } = await import("../lib/pdfExportPipeline");
        const out = await runFullPdfExport({
          originalFileBytes: pdfSourceBytes,
          fabricByPage,
          pageCount: totalPages,
          formFields,
          pdfLinks,
          baseFileName: pdfFileName || "document.pdf",
          pageOverlaySnapshots,
          pdfNativeTextByPage,
          maskedRegions,
        });
        const url = URL.createObjectURL(out.blob);
        setExportResult(url, out.bytes, out.filename);
        setCurrentView("ready");
      } catch (e) {
        console.error("[EditorShell] export failed", e);
        showToast("Something went wrong. Please try again.");
      } finally {
        setIsExporting(false);
      }
    })();
  };

  const jumpToPage = (num: number) => {
    setPage(num);
    const el = document.getElementById(`page-section-${num}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const selectSimpleTool = (tool: typeof activeTool) => {
    setActiveTool(tool);
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <Navbar showActions={false} />
      <UndoHistoryDialog
        open={undoHistoryOpen}
        onClose={() => setUndoHistoryOpen(false)}
      />

      {/* ─── TOP BAR ─── */}
      <header className="mt-[72px] flex h-[56px] shrink-0 items-center gap-2 border-b border-border bg-surface px-3 md:h-[52px] md:px-4">
        {/* Mobile Sidebar Toggle */}
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text md:hidden"
        >
          {sidebarOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>

        {/* Branding removed as it's in the Navbar */}

        {/* File name (centered) */}
        <div className="flex flex-1 items-center justify-center overflow-hidden px-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 transition-colors hover:border-ring md:px-3.5">
            <FileText className="hidden h-3.5 w-3.5 shrink-0 text-muted sm:inline" strokeWidth={1.75} />
            <span className="max-w-[120px] truncate text-[12px] font-medium text-text md:max-w-[200px] md:text-[13px]">
              {pdfFileName || "Untitled"}
            </span>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <div className="hidden h-6 w-px bg-border sm:block" />

          {/* Upload (Icon only on mobile) */}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload PDF"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 font-body text-[13px] font-medium text-text transition-colors hover:bg-surface-3 md:h-auto md:px-4 md:py-[7px]"
          >
            <UploadIcon className="h-3.5 w-3.5" strokeWidth={2} />
            <span className="hidden md:inline">Upload PDF</span>
          </button>

          {/* Apply changes */}
          <button
            type="button"
            disabled={
              !pdfSourceBytes ||
              !isLikelyPdfBytes(pdfSourceBytes) ||
              totalPages < 1
            }
            onClick={handleExport}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 font-body text-[12px] font-medium text-accent-foreground transition-colors hover:bg-accent-hover md:h-auto md:px-[18px] md:py-[7px] md:text-[13px] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="hidden md:inline">Apply changes</span>
            <span className="md:hidden">Export</span>
            <ArrowRight className="hidden h-3.5 w-3.5 md:inline" strokeWidth={2} />
          </button>
        </div>
      </header>

      {/* ─── MAIN BODY ─── */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-[65] bg-black/40 backdrop-blur-[2px] md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ─── LEFT SIDEBAR ─── */}
        <aside
          className={`fixed inset-y-0 left-0 top-[56px] z-[70] flex w-[220px] shrink-0 flex-col overflow-hidden border-r border-border bg-surface transition-transform duration-300 md:static md:top-0 md:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Sidebar title */}
          <div className="flex border-b border-border px-4 py-3">
            <span className="text-[11px] font-bold uppercase tracking-widest text-placeholder">
              Pages Preview
            </span>
          </div>

          {/* Pages list */}
          <div
            className="flex-1 overflow-y-auto p-3"
            style={{ scrollbarWidth: "thin" }}
          >
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => insertPage(0)}
                className="group flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2 text-[11px] text-placeholder transition-all hover:border-accent hover:text-accent"
              >
                <Plus className="h-3.5 w-3.5" /> Insert blank page
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                (num) => (
                  <div key={num} className="group relative">
                    <button
                      type="button"
                      onClick={() => jumpToPage(num)}
                      className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-all ${
                        num === currentPage
                          ? "border-accent/25 bg-accent/10"
                          : "border-transparent hover:border-border hover:bg-surface-2"
                      }`}
                    >
                      <div className="flex h-12 w-9 shrink-0 flex-col gap-0.5 rounded-sm border border-black/10 bg-white p-1">
                        <div className="h-0.5 w-[70%] rounded-sm bg-[#bbb]" />
                        <div className="h-0.5 w-[90%] rounded-sm bg-[#ddd]" />
                        <div className="h-0.5 w-[85%] rounded-sm bg-[#ddd]" />
                        <div className="h-0.5 w-[60%] rounded-sm bg-[#ddd]" />
                      </div>
                      <div className="flex-1">
                        <div className="text-[12px] font-medium text-text">
                          Page {num}
                        </div>
                        <div className="text-[10px] text-placeholder">A4</div>
                      </div>
                    </button>

                    {/* Page actions overlay */}
                    <div className="absolute right-2 top-2 hidden group-hover:flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            confirm(
                              `Delete page ${num}? This cannot be undone.`,
                            )
                          ) {
                            deletePage(num);
                          }
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-md bg-white/80 text-destructive shadow-sm backdrop-blur-sm transition-all hover:bg-destructive hover:text-white"
                        title="Delete page"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => insertPage(num)}
                      className="mt-1 flex w-full scale-y-0 items-center justify-center gap-1 opacity-0 transition-all group-hover:scale-y-100 group-hover:opacity-100"
                    >
                      <div className="h-px flex-1 bg-border/40 group-hover:bg-accent/20" />
                      <span className="flex h-5 w-5 items-center justify-center rounded-full border border-border bg-surface text-placeholder shadow-sm hover:border-accent hover:text-accent">
                        <Plus className="h-3 w-3" />
                      </span>
                      <div className="h-px flex-1 bg-border/40 group-hover:bg-accent/20" />
                    </button>
                  </div>
                ),
              )}
            </div>
          </div>
        </aside>

        {/* ─── CENTER AREA ─── */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {/* Main Tools Toolbar (Sticky) */}
          <div className="sticky top-0 z-[60] flex h-auto shrink-0 items-center gap-2 border-b border-border bg-surface px-3 py-2.5 shadow-sm md:h-14 md:px-4 md:py-2">
            {/* Scroll-left nudge */}
            <button
              type="button"
              title="Scroll tools left"
              onClick={() =>
                toolbarScrollRef.current?.scrollBy({ left: -220, behavior: "smooth" })
              }
              className={`hidden md:flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-muted transition-colors hover:bg-surface-3 hover:text-text ${
                toolbarScrollPos === "start" ? "invisible" : "visible"
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div
              ref={toolbarScrollRef}
              className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-1 md:gap-1.5 md:pb-0 scrollbar-hide"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1 shrink-0">
                <TbBtn
                  active={activeTool === "select"}
                  title="Select (V)"
                  onClick={() => selectSimpleTool("select")}
                >
                  <MousePointer2 className="h-4 w-4" />
                  <span className="hidden md:inline">Select</span>
                </TbBtn>
                <TbBtn
                  active={activeTool === "text"}
                  title="Edit Text (T)"
                  onClick={() => selectSimpleTool("text")}
                >
                  <Type className="h-4 w-4" />
                  <span className="hidden md:inline">Text</span>
                </TbBtn>
                <TbBtn
                  title="Find & Replace (Ctrl+F)"
                  onClick={() => setFindReplaceOpen(true)}
                >
                  <Search className="h-4 w-4" />
                  <span className="hidden md:inline">Find</span>
                </TbBtn>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      enqueueImageInsert(f);
                      setActiveTool("select");
                    }
                    e.target.value = "";
                  }}
                />
                <div className="relative group" ref={imagesBtnRef}>
                  <TbBtn
                    title="Images"
                    active={activeDropdown === "images"}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDropdown(
                        activeDropdown === "images" ? null : "images",
                      );
                    }}
                  >
                    <Image className="h-4 w-4" />
                    <span className="hidden md:inline">Images</span>
                    <ChevronDown className="h-3 w-3" />
                  </TbBtn>
                  {activeDropdown === "images" && imagesBtnRef.current && (
                    <ToolDropdownPortal
                      anchor={imagesBtnRef.current}
                      onClose={() => setActiveDropdown(null)}
                    >
                      <ImagesDropdownContent
                        savedStamps={savedStamps}
                        onUseStamp={insertSavedStamp}
                        onRemoveStamp={removeSavedStamp}
                        onNewImage={() => {
                          imageInputRef.current?.click();
                          setActiveDropdown(null);
                        }}
                        onDeleteExisting={() => {
                          // Toggle the "delete existing image" mode: every
                          // embedded PDF image gets a hover trash button.
                          const next = !deleteImageMode;
                          setDeleteImageMode(next);
                          showToast(
                            next
                              ? "Hover over any PDF image and click the trash icon to delete it. Press Esc to exit."
                              : "Exited delete-image mode.",
                          );
                          setActiveDropdown(null);
                        }}
                        onNewStamp={() => {
                          setStampModalOpen(true);
                          setActiveDropdown(null);
                        }}
                        deleteModeActive={deleteImageMode}
                      />
                    </ToolDropdownPortal>
                  )}
                </div>
              </div>

              <div className="h-6 w-px bg-border" />

              <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1">
                <TbBtn
                  active={activeTool === "draw"}
                  title="Draw (D)"
                  onClick={() => selectSimpleTool("draw")}
                >
                  <Pencil className="h-4 w-4" />
                  <span className="hidden md:inline">Draw</span>
                </TbBtn>

                <div
                  className="relative group"
                  ref={shapesBtnRef}
                  onMouseEnter={() => openDropdownOnHover("shapes")}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <TbBtn
                    active={activeTool === "shapes"}
                    title="Shapes (S)"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTool("shapes");
                      setActiveDropdown(
                        activeDropdown === "shapes" ? null : "shapes",
                      );
                    }}
                  >
                    <Shapes className="h-4 w-4" />
                    <span className="hidden md:inline">Shapes</span>
                    <ChevronDown className="h-3 w-3" />
                  </TbBtn>
                  {activeDropdown === "shapes" && shapesBtnRef.current && (
                    <ToolDropdownPortal
                      anchor={shapesBtnRef.current}
                      onClose={() => setActiveDropdown(null)}
                      onMouseEnter={cancelDropdownClose}
                      onMouseLeave={scheduleDropdownClose}
                    >
                      {SHAPE_OPTIONS.map(({ id, label }) => (
                        <SubOptionBtn
                          key={id}
                          selected={
                            shapeVariant === id && activeTool === "shapes"
                          }
                          label={label}
                          onClick={() => {
                            setShapeVariant(id);
                            setActiveTool("shapes");
                            setActiveDropdown(null);
                          }}
                        />
                      ))}
                    </ToolDropdownPortal>
                  )}
                </div>

                <div
                  className="relative group"
                  ref={annotateBtnRef}
                  onMouseEnter={() => openDropdownOnHover("annotate")}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <TbBtn
                    active={activeTool === "annotate"}
                    title="Annotate (A)"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTool("annotate");
                      setActiveDropdown(
                        activeDropdown === "annotate" ? null : "annotate",
                      );
                    }}
                  >
                    <Highlighter className="h-4 w-4" />
                    <span className="hidden md:inline">Annotate</span>
                    <ChevronDown className="h-3 w-3" />
                  </TbBtn>
                  {activeDropdown === "annotate" && annotateBtnRef.current && (
                    <ToolDropdownPortal
                      anchor={annotateBtnRef.current}
                      onClose={() => setActiveDropdown(null)}
                      onMouseEnter={cancelDropdownClose}
                      onMouseLeave={scheduleDropdownClose}
                    >
                      {ANNOTATE_SECTIONS.map((sec, sIdx) => (
                        <div key={sec.section}>
                          {sIdx > 0 && (
                            <div className="my-1 h-px bg-border" />
                          )}
                          <div className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-placeholder">
                            {sec.section}
                          </div>
                          {sec.items.map(({ id, label }) => (
                            <div key={id} className="flex flex-col">
                              <SubOptionBtn
                                selected={
                                  annotateVariant === id &&
                                  activeTool === "annotate"
                                }
                                label={label}
                                onClick={() => {
                                  setAnnotateVariant(id);
                                  setActiveTool("annotate");
                                  setActiveDropdown(null);
                                }}
                              />
                              {id === "freehand-highlight" && (
                                <div className="flex items-center gap-1.5 px-3 pb-1.5">
                                  {FREEHAND_HIGHLIGHT_PRESETS.map((c) => (
                                    <button
                                      key={c}
                                      type="button"
                                      aria-label={`Highlight color ${c}`}
                                      className={`h-4 w-4 shrink-0 rounded-full border border-border shadow-sm transition-transform hover:scale-110 ${
                                        freehandHighlightColor === c
                                          ? "ring-1 ring-accent ring-offset-1"
                                          : ""
                                      }`}
                                      style={{ background: c }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFreehandHighlightColor(c);
                                        setAnnotateVariant(
                                          "freehand-highlight",
                                        );
                                        setActiveTool("annotate");
                                      }}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </ToolDropdownPortal>
                  )}
                </div>

                <TbBtn
                  active={activeTool === "whiteout"}
                  title="Whiteout (W)"
                  onClick={() => selectSimpleTool("whiteout")}
                >
                  <Eraser className="h-4 w-4" />
                  <span className="hidden md:inline">Whiteout</span>
                </TbBtn>
              </div>

              <div className="h-6 w-px bg-border" />

              <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1">
                <TbBtn
                  active={activeTool === "links"}
                  title="Links"
                  onClick={() => selectSimpleTool("links")}
                >
                  <Link2 className="h-4 w-4" />
                  <span className="hidden md:inline">Links</span>
                </TbBtn>
                <TbBtn
                  title="Signature (G)"
                  onClick={() => {
                    setSignModalOpen(true);
                  }}
                >
                  <Pen className="h-4 w-4" />
                  <span className="hidden md:inline">Sign</span>
                </TbBtn>

                <div
                  className="relative group"
                  ref={formsBtnRef}
                  onMouseEnter={() => openDropdownOnHover("forms")}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <TbBtn
                    active={activeTool === "forms"}
                    title="Form Fields (F)"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTool("forms");
                      setActiveDropdown(
                        activeDropdown === "forms" ? null : "forms",
                      );
                    }}
                  >
                    <ListChecks className="h-4 w-4" />
                    <span className="hidden md:inline">Forms</span>
                    <ChevronDown className="h-3 w-3" />
                  </TbBtn>
                  {activeDropdown === "forms" && formsBtnRef.current && (
                    <ToolDropdownPortal
                      anchor={formsBtnRef.current}
                      onClose={() => setActiveDropdown(null)}
                      onMouseEnter={cancelDropdownClose}
                      onMouseLeave={scheduleDropdownClose}
                    >
                      <div className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-placeholder">
                        Add text and symbols
                      </div>
                      {SYMBOL_OPTIONS.map(({ id, label, text }) => (
                        <SubOptionBtn
                          key={id}
                          label={label}
                          onClick={() => {
                            enqueueTextInsert(text);
                            setActiveTool("select");
                            setActiveDropdown(null);
                          }}
                        />
                      ))}
                      <div className="my-1 h-px bg-border" />
                      <div className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-placeholder">
                        Add form fields
                      </div>
                      {FORM_OPTIONS.map(({ id, label }) => (
                        <SubOptionBtn
                          key={id}
                          selected={
                            formFieldVariant === id && activeTool === "forms"
                          }
                          label={label}
                          onClick={() => {
                            setFormFieldVariant(id);
                            setActiveTool("forms");
                            setActiveDropdown(null);
                          }}
                        />
                      ))}
                    </ToolDropdownPortal>
                  )}
                </div>
              </div>

              <div className="h-6 w-px bg-border" />

              <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1">
                <TbBtn
                  onClick={() => {
                    if (currentPage > 1) jumpToPage(currentPage - 1);
                  }}
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </TbBtn>
                <div className="flex items-center gap-1 px-2 text-[13px] font-medium text-text">
                  <span>{totalPages > 0 ? currentPage : "—"}</span>
                  <span className="text-placeholder">/</span>
                  <span>{totalPages > 0 ? totalPages : "—"}</span>
                </div>
                <TbBtn
                  onClick={() => {
                    if (currentPage < totalPages) jumpToPage(currentPage + 1);
                  }}
                  disabled={currentPage >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </TbBtn>
              </div>

              <div className="flex items-center gap-0.5 rounded-lg border border-border bg-surface-2 p-1">
                <TbBtn
                  onClick={zoomOut}
                  title="Zoom out"
                  disabled={zoomLevel <= 0.5}
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </TbBtn>
                <span className="min-w-[44px] text-center text-[12px] font-medium text-text">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <TbBtn
                  onClick={zoomIn}
                  title="Zoom in"
                  disabled={zoomLevel >= 3.0}
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </TbBtn>
              </div>

              <div className="hidden h-6 w-px bg-border lg:block" />

              <div className="hidden items-center gap-1 rounded-lg border border-border bg-surface-2 p-1 lg:flex">
                <TbBtn
                  onClick={() => insertPage(totalPages)}
                  title="Append blank page"
                >
                  <Plus className="h-4 w-4" />
                </TbBtn>
              </div>

              <div className="flex-1" />

              <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1">
                <TbBtn
                  disabled={!hasHistory}
                  onClick={() => undoLast()}
                  title="Undo (Ctrl+Z)"
                >
                  <Undo2 className="h-4 w-4" />
                  <span className="hidden md:inline">Undo</span>
                </TbBtn>
                <TbBtn
                  disabled={!hasRedo}
                  onClick={() => void redoLast()}
                  title="Redo (Ctrl+Y)"
                >
                  <Redo2 className="h-4 w-4" />
                  <span className="hidden md:inline">Redo</span>
                </TbBtn>
                <TbBtn
                  disabled={!hasHistory}
                  className="hidden md:flex"
                  onClick={() => setUndoHistoryOpen(true)}
                  title="Undo history"
                >
                  <ChevronDown className="h-4 w-4" />
                </TbBtn>
              </div>
            </div>
            {/* Scroll-right nudge */}
            <button
              type="button"
              title="Scroll tools right"
              onClick={() =>
                toolbarScrollRef.current?.scrollBy({ left: 220, behavior: "smooth" })
              }
              className={`hidden md:flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-muted transition-colors hover:bg-surface-3 hover:text-text ${
                toolbarScrollPos === "end" ? "invisible" : "visible"
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Canvas area */}
          <div className="editor-canvas-bg flex-1 overflow-auto">
            {children}
          </div>

          {/* Page bar (bottom) */}
          <div className="flex h-11 shrink-0 items-center gap-2 border-t border-border bg-surface px-4 md:h-12">
            <span className="hidden text-[11px] text-placeholder sm:inline">
              Pages:
            </span>
            <div
              className="flex flex-1 items-center gap-1.5 overflow-x-auto"
              style={{ scrollbarWidth: "none" }}
            >
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                (num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => jumpToPage(num)}
                    className={`relative h-8 w-6 shrink-0 cursor-pointer rounded-[3px] border-2 bg-white transition-all md:h-9 md:w-7 ${
                      num === currentPage
                        ? "border-accent"
                        : "border-transparent hover:border-border"
                    }`}
                  >
                    <span className="absolute bottom-px w-full text-center text-[7px] text-[#999]">
                      {num}
                    </span>
                  </button>
                ),
              )}
              <button
                type="button"
                onClick={() => insertPage(totalPages)}
                className="flex h-8 shrink-0 items-center gap-1 rounded-md border border-dashed border-border bg-surface-2 px-2 text-[11px] text-placeholder transition-all hover:border-accent hover:text-accent md:h-9 md:px-3 md:text-[12px]"
              >
                <Plus className="h-3 w-3" />{" "}
                <span className="hidden sm:inline">Page</span>
              </button>
            </div>
            <span className="hidden shrink-0 text-[11px] text-placeholder sm:inline">
              {totalPages > 0 ? `A4 · 794 × 1123 px` : ""}
            </span>
          </div>
        </main>
      </div>

      {/* ─── Signature Modal ─── */}
      <CreateSignatureModal
        open={signModalOpen}
        onClose={() => setSignModalOpen(false)}
      />

      {/* ─── Stamp Modal ─── */}
      <CreateStampModal
        open={stampModalOpen}
        onClose={() => setStampModalOpen(false)}
      />

      {/* ─── Find & Replace Modal ─── */}
      <FindReplaceModal
        open={findReplaceOpen}
        onClose={() => setFindReplaceOpen(false)}
      />
    </div>
  );
}

function ImagesDropdownContent({
  savedStamps,
  onUseStamp,
  onRemoveStamp,
  onNewImage,
  onDeleteExisting,
  onNewStamp,
  deleteModeActive,
}: {
  savedStamps: import("../types/stamps").SavedStamp[];
  onUseStamp: (id: string) => void;
  onRemoveStamp: (id: string) => void;
  onNewImage: () => void;
  onDeleteExisting: () => void;
  onNewStamp: () => void;
  deleteModeActive: boolean;
}) {
  return (
    <div className="flex w-[240px] flex-col gap-1.5">
      {savedStamps.length > 0 ? (
        <div className="flex max-h-[220px] flex-col gap-1 overflow-y-auto pb-1">
          {savedStamps.map((stamp) => (
            <div
              key={stamp.id}
              className="group relative flex items-center gap-2 rounded-md border border-border bg-surface-2 p-1.5"
            >
              <button
                type="button"
                onClick={() => onUseStamp(stamp.id)}
                className="flex flex-1 items-center justify-start"
                title={`Insert "${stamp.subject}"`}
              >
                <img
                  src={stamp.dataUrl}
                  alt={stamp.subject}
                  className="max-h-12 max-w-full object-contain"
                />
              </button>
              <button
                type="button"
                aria-label="Remove stamp"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveStamp(stamp.id);
                }}
                className="rounded p-1 text-muted opacity-0 transition-opacity hover:bg-surface-3 hover:text-destructive group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <button
        type="button"
        onClick={onNewImage}
        className="w-full rounded-md border border-accent/40 bg-accent/5 px-3 py-2 text-[13px] font-medium text-accent transition-colors hover:bg-accent/10"
      >
        + New Image
      </button>
      <button
        type="button"
        onClick={onDeleteExisting}
        className={`w-full rounded-md border px-3 py-2 text-[13px] font-medium transition-colors ${
          deleteModeActive
            ? "border-destructive bg-destructive/10 text-destructive"
            : "border-border bg-surface-2 text-text hover:bg-surface-3"
        }`}
      >
        {deleteModeActive ? "Done deleting images" : "Delete existing image"}
      </button>
      <button
        type="button"
        onClick={onNewStamp}
        className="flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-surface-2 px-3 py-2 text-[13px] font-medium text-text transition-colors hover:bg-surface-3"
      >
        <Pen className="h-3.5 w-3.5" /> New Stamp
      </button>
    </div>
  );
}

function ToolDropdownPortal({
  anchor,
  children,
  onMouseEnter,
  onMouseLeave,
}: {
  anchor: HTMLElement;
  onClose: () => void;
  children: ReactNode;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}) {
  const rect = anchor.getBoundingClientRect();
  return createPortal(
    <div
      className="fixed z-[300] pt-1"
      style={{
        top: rect.bottom,
        left: Math.max(8, Math.min(window.innerWidth - 150, rect.left)),
      }}
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="min-w-[140px] rounded-lg border border-border bg-surface p-1.5 shadow-2xl">
        {children}
      </div>
    </div>,
    document.body,
  );
}
