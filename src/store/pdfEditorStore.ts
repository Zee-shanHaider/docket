import { Canvas } from "fabric";
import { getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import { create } from "zustand";
import { fabricHistoryRuntime } from "../lib/fabricHistoryRuntime";
import { revertHistoryEntries } from "../lib/fabricHistoryRevert";
import {
  findObjectByHistoryId,
  serializeFabricObjectForHistory,
  enlivenFabricObjectFromSnapshot,
  assignFabricHistoryId,
} from "../lib/fabricHistoryHelpers";
import type { FormFieldMeta } from "../types/formFields";
import type { PdfLinkEntry } from "../types/pdfLinks";
import type {
  PendingSignatureInsert,
  SavedSignature,
} from "../types/signatures";
import type { PendingStampInsert, SavedStamp } from "../types/stamps";
import type {
  DistributiveOmit,
  FabricHistoryEntry,
  HistoryEntry,
} from "../types/fabricHistory";
import type {
  AnnotateVariant,
  CommentEntry,
  EditorTool,
  FormFieldVariant,
  ShapeVariant,
} from "../types/editorTools";
import {
  capturePageOverlay,
  type PageOverlaySnapshot,
} from "../lib/pageOverlaySnapshot";
import type {
  PdfNativeTextOriginalBounds,
  PdfNativeTextRunState,
} from "../types/pdfNativeText";
import { clearPageCache } from "../utils/pdfCache";

const MIN_ZOOM = 0.5;
const MAX_HISTORY_ENTRIES = 50;
const MAX_ZOOM = 3.0;
const ZOOM_STEP = 0.1;

const getInitialZoom = () => {
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    // Mobile: keep the page comfortably readable without over-zooming so
    // it stays close to the screen width and is easy to scroll through.
    return 1.5;
  }
  return 0.7;
};

const THEME_STORAGE_KEY = "docket-theme";

const getInitialTheme = (): Theme => {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

const applyThemeClass = (theme: Theme) => {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
};

const persistTheme = (theme: Theme) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
};

export type {
  AnnotateVariant,
  CommentEntry,
  EditorTool,
  FormFieldVariant,
  ShapeVariant,
};

export type EditorMainView = "editor" | "ready";
export type Theme = "light" | "dark";

export type PdfEditorState = {
  pdf: PDFDocumentProxy | null;
  /** Original bytes for pdf-lib export (parallel to PDF.js proxy). */
  pdfSourceBytes: Uint8Array | null;
  pdfFileName: string;
  currentPage: number;
  /**
   * A page the viewer should scroll into view (e.g. a freshly inserted page).
   * Null when there's no pending request. Consumed/cleared by the viewer.
   */
  pendingScrollPage: number | null;
  totalPages: number;
  zoomLevel: number;
  activeTool: EditorTool;
  shapeVariant: ShapeVariant;
  annotateVariant: AnnotateVariant;
  /** Stroke color (rgba) used by the FREEHAND Highlight marker brush. */
  freehandHighlightColor: string;
  /** When true, hovering a PDF-embedded image shows a per-image trash button. */
  deleteImageMode: boolean;
  formFieldVariant: FormFieldVariant;
  formFields: FormFieldMeta[];
  selectedFormFieldId: string | null;
  /** Hyperlink regions (normalized geometry); Fabric rects reference `data.linkId`. */
  pdfLinks: PdfLinkEntry[];
  selectedPdfLinkId: string | null;
  comments: CommentEntry[];
  /** Comment id open in sidebar (new or existing). */
  activeCommentId: string | null;
  commentPanelOpen: boolean;
  fabricByPage: Map<number, Canvas>;
  /**
   * User-drawn Fabric overlay per page (shapes, stamps, etc.) captured when leaving the page.
   * Live canvas in `fabricByPage` wins at export; this backs non-visible pages.
   */
  pageOverlaySnapshots: Map<number, PageOverlaySnapshot>;
  /**
   * Extracted PDF text runs edited in Fabric, keyed by 1-based page then runId.
   * Survives canvas rebuild (zoom) and is used when exporting pages without a live Fabric instance.
   */
  pdfNativeTextByPage: Map<number, Map<string, PdfNativeTextRunState>>;
  /** Picked up by PDFViewer to insert on the current page’s Fabric canvas. */
  pendingImageInsert: File | null;
  /** Insert Fabric image from Sign modal (centered, or at last cursor position on overlay). */
  pendingSignature: PendingSignatureInsert | null;
  /** Insert plain IText (quick symbols like ✓, ✗, IA, •) at the center of the current page. */
  pendingTextInsert: string | null;
  savedSignatures: SavedSignature[];
  /** Stamps the user has created and can re-place from the Images dropdown. */
  savedStamps: SavedStamp[];
  /** Picked up by PDFViewer to insert a stamp on the current page. */
  pendingStampInsert: PendingStampInsert | null;
  /** Newest first; global across PDF pages. */
  history: HistoryEntry[];
  /**
   * Stack of entries that were undone and can be redone, newest on top.
   * Each entry stores `redoSnapshot` (the post-edit state) for `modify` so we
   * can re-apply forward; `add`/`delete` only need their original snapshot.
   */
  redoStack: (HistoryEntry & { redoSnapshot?: string })[];
  /** Object URL for last successful export (revoke when replacing or clearing). */
  exportedBlobUrl: string | null;
  exportedBytes: Uint8Array | null;
  exportedFilename: string;
  isExporting: boolean;
  currentView: EditorMainView;
  toastMessage: string | null;
  theme: Theme;
  maskedRegions: Map<
    number,
    { bounds: PdfNativeTextOriginalBounds; fill: string }[]
  >;
};

export type PdfEditorActions = {
  loadPdfFromBytes: (
    data: Uint8Array,
    fileName: string,
    options?: { keepState?: boolean },
  ) => Promise<void>;
  loadBlankA4: () => Promise<void>;
  loadFile: (file: File) => Promise<void>;
  setPage: (page: number) => void;
  requestScrollToPage: (page: number) => void;
  clearPendingScrollPage: () => void;
  setZoomLevel: (level: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setActiveTool: (tool: EditorTool) => void;
  setShapeVariant: (v: ShapeVariant) => void;
  setAnnotateVariant: (v: AnnotateVariant) => void;
  setFreehandHighlightColor: (color: string) => void;
  setDeleteImageMode: (on: boolean) => void;
  setFormFieldVariant: (v: FormFieldVariant) => void;
  addFormField: (meta: Omit<FormFieldMeta, "id">) => FormFieldMeta;
  updateFormField: (id: string, patch: Partial<FormFieldMeta>) => void;
  removeFormField: (id: string) => void;
  setSelectedFormFieldId: (id: string | null) => void;
  addPdfLink: (
    entry: Omit<PdfLinkEntry, "id" | "linkType" | "value"> & {
      linkType?: PdfLinkEntry["linkType"];
      value?: string;
    },
  ) => PdfLinkEntry;
  updatePdfLink: (
    id: string,
    patch: Partial<
      Pick<PdfLinkEntry, "linkType" | "value" | "position" | "size">
    >,
  ) => void;
  removePdfLink: (id: string) => void;
  setSelectedPdfLinkId: (
    id: string | null,
    anchor?: { x: number; y: number } | null,
  ) => void;
  addCommentAt: (page: number, sceneX: number, sceneY: number) => string;
  updateCommentBody: (id: string, body: string) => void;
  updateCommentPosition: (id: string, sceneX: number, sceneY: number) => void;
  removeComment: (id: string) => void;
  setActiveCommentId: (id: string | null) => void;
  setCommentPanelOpen: (open: boolean) => void;
  registerFabric: (page: number, canvas: Canvas) => Promise<void>;
  /** Replace or remove persisted overlay for a page (omit snapshot when canvas had no overlay objects). */
  savePageOverlaySnapshot: (
    page: number,
    snapshot: PageOverlaySnapshot | null,
  ) => void;
  setPdfNativeTextRun: (
    page: number,
    runId: string,
    state: PdfNativeTextRunState,
  ) => void;
  removePdfNativeTextRun: (page: number, runId: string) => void;
  addMaskedRegion: (
    page: number,
    bounds: PdfNativeTextOriginalBounds,
    fill: string,
  ) => void;
  removeMaskedRegion: (
    page: number,
    bounds: PdfNativeTextOriginalBounds,
  ) => void;
  disposeFabric: (page: number) => Promise<void>;
  unregisterFabricPage: (page: number) => void;
  disposeAllFabric: () => Promise<void>;
  reset: () => Promise<void>;
  enqueueImageInsert: (file: File) => void;
  clearPendingImageInsert: () => void;
  enqueueSignatureDataUrl: (dataUrl: string, placeAtCursor?: boolean) => void;
  clearPendingSignatureDataUrl: () => void;
  enqueueTextInsert: (text: string) => void;
  clearPendingTextInsert: () => void;
  addSavedSignature: (dataUrl: string) => SavedSignature;
  removeSavedSignature: (id: string) => void;
  addSavedStamp: (
    entry: Omit<SavedStamp, "id" | "createdAt"> & {
      createdAt?: string;
    },
  ) => SavedStamp;
  removeSavedStamp: (id: string) => void;
  enqueueStampInsert: (insert: PendingStampInsert) => void;
  clearPendingStampInsert: () => void;
  addHistory: (
    entry: DistributiveOmit<HistoryEntry, "id" | "timestamp"> & {
      id?: string;
      timestamp?: Date;
    },
  ) => void;
  revertEntries: (entryIds: string[]) => Promise<void>;
  undoLast: () => void;
  redoLast: () => Promise<void>;
  setCurrentView: (view: EditorMainView) => void;
  setExportResult: (url: string, bytes: Uint8Array, filename: string) => void;
  clearExportResult: () => void;
  setIsExporting: (v: boolean) => void;
  showToast: (message: string) => void;
  dismissToast: () => void;
  insertPage: (afterPage: number) => Promise<void>;
  deletePage: (page: number) => Promise<void>;
  rotatePage: (pageNum: number, deltaDegrees: number) => Promise<void>;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
};

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

function newCommentId(): string {
  return `c-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function newFormFieldId(): string {
  return `ff-${crypto.randomUUID()}`;
}

function newPdfLinkId(): string {
  return `lnk-${crypto.randomUUID()}`;
}

function newSavedSignatureId(): string {
  return `sig-${crypto.randomUUID()}`;
}

function slugPdfName(prefix: string): string {
  const s = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  return s.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function revokeIfUrl(url: string | null): void {
  if (url) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
}

async function disposeAllFabricFromMap(
  map: Map<number, Canvas>,
): Promise<void> {
  for (const c of map.values()) {
    await c.dispose();
  }
}

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);

export const usePdfEditorStore = create<PdfEditorState & PdfEditorActions>(
  (set, get) => ({
    pdf: null,
    pdfSourceBytes: null,
    pdfFileName: "",
    currentPage: 1,
    pendingScrollPage: null,
    totalPages: 0,
    zoomLevel: getInitialZoom(),
    activeTool: "select",
    shapeVariant: "rectangle",
    annotateVariant: "highlight",
    freehandHighlightColor: "rgba(255, 235, 59, 0.45)",
    deleteImageMode: false,
    formFieldVariant: "text",
    formFields: [],
    selectedFormFieldId: null,
    pdfLinks: [],
    selectedPdfLinkId: null,
    comments: [],
    activeCommentId: null,
    commentPanelOpen: false,
    fabricByPage: new Map(),
    pageOverlaySnapshots: new Map(),
    pdfNativeTextByPage: new Map(),
    pendingImageInsert: null,
    pendingSignature: null,
    pendingTextInsert: null,
    savedSignatures: [],
    savedStamps: [],
    pendingStampInsert: null,
    history: [],
    redoStack: [],
    exportedBlobUrl: null,
    exportedBytes: null,
    exportedFilename: "",
    isExporting: false,
    currentView: "editor",
    toastMessage: null,
    theme: initialTheme,
    maskedRegions: new Map(),

    loadPdfFromBytes: async (data, fileName, options = {}) => {
      const prev = get().pdf;
      const fabrics = get().fabricByPage;
      await disposeAllFabricFromMap(fabrics);
      if (prev) {
        await prev.destroy();
      }

      // The page-data cache is keyed by page number only. When the document
      // changes — a new file, or an insert/delete/rotate that re-saves and
      // reloads the PDF — the same page numbers now map to different content.
      // Clearing here prevents stale text geometry from a removed page from
      // leaking onto other pages (random selectable lines, unselectable text).
      clearPageCache();

      const bytesForPdfJs = new Uint8Array(data);
      const bytesForPdfLib = new Uint8Array(data);
      const loadingTask = getDocument({ data: bytesForPdfJs });
      const pdf = await loadingTask.promise;
      const prevUrl = get().exportedBlobUrl;
      revokeIfUrl(prevUrl);

      const stateUpdate: Partial<PdfEditorState> = {
        pdf,
        pdfSourceBytes: bytesForPdfLib,
        pdfFileName: fileName,
        totalPages: pdf.numPages,
        currentPage: 1,
        pendingScrollPage: null,
        fabricByPage: new Map(),
        zoomLevel: get().zoomLevel || getInitialZoom(),
        activeTool: "select",
        exportedBlobUrl: null,
        exportedBytes: null,
        exportedFilename: "",
        currentView: "editor",
        isExporting: false,
      };

      if (!options.keepState) {
        Object.assign(stateUpdate, {
          pageOverlaySnapshots: new Map(),
          pdfNativeTextByPage: new Map(),
          formFields: [],
          selectedFormFieldId: null,
          maskedRegions: new Map(),
          pdfLinks: [],
          selectedPdfLinkId: null,
          comments: [],
          activeCommentId: null,
          commentPanelOpen: false,
          pendingImageInsert: null,
          pendingSignature: null,
          pendingStampInsert: null,
          pendingTextInsert: null,
          history: [],
          redoStack: [],
        });
      }

      set(stateUpdate);
    },

    loadBlankA4: async () => {
      const { PDFDocument, PageSizes } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      doc.addPage(PageSizes.A4);
      const bytes = await doc.save();
      await get().loadPdfFromBytes(bytes, "Blank document.pdf");
    },

    loadFile: async (file) => {
      const buf = new Uint8Array(await file.arrayBuffer());
      await get().loadPdfFromBytes(buf, file.name);
    },

    setPage: (page) => {
      const { totalPages } = get();
      if (totalPages < 1) return;
      const next = Math.min(totalPages, Math.max(1, Math.floor(page)));
      set({ currentPage: next });
    },

    requestScrollToPage: (page) => {
      const { totalPages } = get();
      if (totalPages < 1) return;
      const next = Math.min(totalPages, Math.max(1, Math.floor(page)));
      set({ currentPage: next, pendingScrollPage: next });
    },

    clearPendingScrollPage: () => set({ pendingScrollPage: null }),

    setZoomLevel: (level) => set({ zoomLevel: clampZoom(level) }),

    zoomIn: () =>
      set((s) => ({ zoomLevel: clampZoom(s.zoomLevel + ZOOM_STEP) })),

    zoomOut: () =>
      set((s) => ({ zoomLevel: clampZoom(s.zoomLevel - ZOOM_STEP) })),

    setActiveTool: (tool) => set({ activeTool: tool }),

    setShapeVariant: (v) => set({ shapeVariant: v }),

    setAnnotateVariant: (v) => set({ annotateVariant: v }),

    setFreehandHighlightColor: (color) =>
      set({ freehandHighlightColor: color }),

    setDeleteImageMode: (on) => set({ deleteImageMode: on }),

    setFormFieldVariant: (v) => set({ formFieldVariant: v }),

    addFormField: (partial) => {
      const id = newFormFieldId();
      const type = partial.type;
      const uniqueName = slugPdfName(type);
      const entry: FormFieldMeta = {
        id,
        page: partial.page,
        type,
        name: partial.name || uniqueName,
        position: { ...partial.position },
        size: { ...partial.size },
        options:
          type === "dropdown"
            ? partial.options?.length
              ? [...partial.options]
              : ["Option 1", "Option 2"]
            : partial.options?.length
              ? [...partial.options]
              : [],
        required: partial.required ?? false,
        placeholder:
          partial.placeholder ??
          (type === "text" || type === "dropdown" ? "Sample text" : ""),
        radioGroupName:
          partial.radioGroupName?.trim() || `group_${id.slice(3, 11)}`,
        radioOptionId: partial.radioOptionId?.trim() || slugPdfName("opt"),
        buttonLabel: partial.buttonLabel ?? (type === "button" ? "Button" : ""),
        borderColor: partial.borderColor ?? "#dc2626",
        textColor: partial.textColor ?? "#9ca3af",
        fontSize: partial.fontSize ?? 14,
      };
      set((s) => ({ formFields: [...s.formFields, entry] }));
      return entry;
    },

    updateFormField: (id, patch) => {
      set((s) => ({
        formFields: s.formFields.map((f) => {
          if (f.id !== id) return f;
          const next: FormFieldMeta = { ...f, ...patch };
          if (patch.position)
            next.position = { ...f.position, ...patch.position };
          if (patch.size) next.size = { ...f.size, ...patch.size };
          if (patch.options) next.options = [...patch.options];
          return next;
        }),
      }));
    },

    removeFormField: (id) => {
      set((s) => ({
        formFields: s.formFields.filter((f) => f.id !== id),
        selectedFormFieldId:
          s.selectedFormFieldId === id ? null : s.selectedFormFieldId,
      }));
    },

    setSelectedFormFieldId: (id) => set({ selectedFormFieldId: id }),

    addPdfLink: (partial) => {
      const id = newPdfLinkId();
      const entry: PdfLinkEntry = {
        id,
        page: partial.page,
        position: { ...partial.position },
        size: { ...partial.size },
        linkType: partial.linkType ?? "url",
        value: partial.value ?? "",
      };
      set((s) => ({ pdfLinks: [...s.pdfLinks, entry] }));
      return entry;
    },

    updatePdfLink: (id, patch) => {
      set((s) => ({
        pdfLinks: s.pdfLinks.map((l) => {
          if (l.id !== id) return l;
          const next = { ...l, ...patch };
          if (patch.position)
            next.position = { ...l.position, ...patch.position };
          if (patch.size) next.size = { ...l.size, ...patch.size };
          return next;
        }),
      }));
    },

    removePdfLink: (id) => {
      set((s) => ({
        pdfLinks: s.pdfLinks.filter((l) => l.id !== id),
        selectedPdfLinkId:
          s.selectedPdfLinkId === id ? null : s.selectedPdfLinkId,
      }));
    },

    setSelectedPdfLinkId: (id) => set({ selectedPdfLinkId: id }),

    addCommentAt: (page, sceneX, sceneY) => {
      const id = newCommentId();
      const entry: CommentEntry = {
        id,
        page,
        sceneX,
        sceneY,
        body: "",
      };
      set((s) => ({
        comments: [...s.comments, entry],
        activeCommentId: id,
        commentPanelOpen: true,
      }));
      return id;
    },

    updateCommentBody: (id, body) => {
      set((s) => ({
        comments: s.comments.map((c) => (c.id === id ? { ...c, body } : c)),
      }));
    },

    updateCommentPosition: (id, sceneX, sceneY) => {
      set((s) => ({
        comments: s.comments.map((c) =>
          c.id === id ? { ...c, sceneX, sceneY } : c,
        ),
      }));
    },

    removeComment: (id) => {
      set((s) => ({
        comments: s.comments.filter((c) => c.id !== id),
        activeCommentId: s.activeCommentId === id ? null : s.activeCommentId,
      }));
    },

    setActiveCommentId: (id) => set({ activeCommentId: id }),

    setCommentPanelOpen: (open) => set({ commentPanelOpen: open }),

    registerFabric: async (page, canvas) => {
      const prev = get().fabricByPage.get(page);
      if (prev && prev !== canvas) {
        await prev.dispose();
      }
      set((state) => {
        const next = new Map(state.fabricByPage);
        next.set(page, canvas);
        return { fabricByPage: next };
      });
    },

    savePageOverlaySnapshot: (page, snapshot) => {
      set((state) => {
        const next = new Map(state.pageOverlaySnapshots);
        if (!snapshot || snapshot.objects.length === 0) {
          next.delete(page);
        } else {
          next.set(page, {
            width: snapshot.width,
            height: snapshot.height,
            objects: snapshot.objects.map((o) => ({ ...o })),
          });
        }
        return { pageOverlaySnapshots: next };
      });
    },

    setPdfNativeTextRun: (page, runId, state) => {
      set((s) => {
        const outer = new Map(s.pdfNativeTextByPage);
        const prevInner =
          outer.get(page) ?? new Map<string, PdfNativeTextRunState>();
        const inner = new Map(prevInner);
        inner.set(runId, { ...state });
        outer.set(page, inner);
        return { pdfNativeTextByPage: outer };
      });
    },

    removePdfNativeTextRun: (page, runId) => {
      set((s) => {
        const outer = new Map(s.pdfNativeTextByPage);
        const inner = new Map(outer.get(page) ?? new Map());
        inner.delete(runId);
        outer.set(page, inner);
        return { pdfNativeTextByPage: outer };
      });
    },

    addMaskedRegion: (page, bounds, fill) => {
      set((s) => {
        const next = new Map(s.maskedRegions);
        const prev = next.get(page) ?? [];
        next.set(page, [...prev, { bounds, fill }]);
        return { maskedRegions: next };
      });
    },

    removeMaskedRegion: (page, bounds) => {
      set((s) => {
        const next = new Map(s.maskedRegions);
        const prev = next.get(page) ?? [];
        next.set(
          page,
          prev.filter(
            (m) =>
              m.bounds.minX !== bounds.minX || m.bounds.minY !== bounds.minY,
          ),
        );
        return { maskedRegions: next };
      });
    },

    disposeFabric: async (page) => {
      const c = get().fabricByPage.get(page);
      if (c) {
        await c.dispose();
      }
      set((state) => {
        const next = new Map(state.fabricByPage);
        next.delete(page);
        return { fabricByPage: next };
      });
    },

    unregisterFabricPage: (page) => {
      set((state) => {
        const next = new Map(state.fabricByPage);
        next.delete(page);
        return { fabricByPage: next };
      });
    },

    disposeAllFabric: async () => {
      const map = get().fabricByPage;
      await disposeAllFabricFromMap(map);
      set({ fabricByPage: new Map() });
    },

    enqueueImageInsert: (file) => set({ pendingImageInsert: file }),

    clearPendingImageInsert: () => set({ pendingImageInsert: null }),

    enqueueSignatureDataUrl: (dataUrl, placeAtCursor = false) =>
      set({ pendingSignature: { dataUrl, placeAtCursor } }),

    clearPendingSignatureDataUrl: () => set({ pendingSignature: null }),

    enqueueTextInsert: (text) => set({ pendingTextInsert: text }),

    clearPendingTextInsert: () => set({ pendingTextInsert: null }),

    addSavedSignature: (dataUrl) => {
      const entry: SavedSignature = {
        id: newSavedSignatureId(),
        dataUrl,
        createdAt: Date.now(),
      };
      set((s) => ({ savedSignatures: [...s.savedSignatures, entry] }));
      return entry;
    },

    removeSavedSignature: (id) => {
      set((s) => ({
        savedSignatures: s.savedSignatures.filter((x) => x.id !== id),
      }));
    },

    addSavedStamp: (partial) => {
      const entry: SavedStamp = {
        id: `stmp-${crypto.randomUUID()}`,
        subject: partial.subject,
        author: partial.author,
        color: partial.color,
        dataUrl: partial.dataUrl,
        createdAt: partial.createdAt ?? new Date().toISOString(),
      };
      set((s) => ({ savedStamps: [...s.savedStamps, entry] }));
      return entry;
    },

    removeSavedStamp: (id) => {
      set((s) => ({
        savedStamps: s.savedStamps.filter((x) => x.id !== id),
      }));
    },

    enqueueStampInsert: (insert) => set({ pendingStampInsert: insert }),

    clearPendingStampInsert: () => set({ pendingStampInsert: null }),

    addHistory: (partial) => {
      const id = partial.id ?? crypto.randomUUID();
      const entry: HistoryEntry = {
        ...partial,
        id,
        timestamp: partial.timestamp ?? new Date(),
      };
      set((s) => ({
        history: [entry, ...s.history].slice(0, MAX_HISTORY_ENTRIES),
        // Any new user action invalidates the redo stack.
        redoStack: [],
      }));
    },

    revertEntries: async (entryIds) => {
      const idSet = new Set(entryIds);
      const { fabricByPage, history } = get();
      const toRevert = history
        .filter((e) => idSet.has(e.id))
        .sort((a, b) => history.indexOf(a) - history.indexOf(b));

      // For `modify` entries, capture the current (post-edit) snapshot before
      // reverting so we can re-apply forward on redo.
      const redoEntries = toRevert.map((entry) => {
        if (entry.action === "modify") {
          const canvas = fabricByPage.get(entry.pageNumber);
          if (canvas) {
            const obj = findObjectByHistoryId(canvas, entry.fabricObjectId);
            if (obj) {
              return {
                ...entry,
                redoSnapshot: serializeFabricObjectForHistory(obj),
              };
            }
          }
        }
        return { ...entry };
      });

      // Embedded-image deletions are reverted by dropping their masked
      // region from the store; Fabric-object edits revert on their canvas.
      for (const entry of toRevert) {
        if (entry.kind === "maskedRegion") {
          get().removeMaskedRegion(entry.pageNumber, entry.bounds);
        }
      }
      const fabricEntries = toRevert.filter(
        (e): e is FabricHistoryEntry => e.kind === "fabric",
      );
      if (fabricEntries.length > 0) {
        await fabricHistoryRuntime.runSuppressedAsync(() =>
          revertHistoryEntries(fabricEntries, fabricByPage),
        );
      }
      set((s) => ({
        history: s.history.filter((e) => !idSet.has(e.id)),
        redoStack: [...redoEntries, ...s.redoStack].slice(
          0,
          MAX_HISTORY_ENTRIES,
        ),
      }));
    },

    undoLast: () => {
      const h = get().history;
      const first = h[0];
      if (!first) return;
      void get().revertEntries([first.id]);
    },

    redoLast: async () => {
      const stack = get().redoStack;
      const entry = stack[0];
      if (!entry) return;

      // Embedded-image deletion: re-add its masked region (no canvas needed).
      if (entry.kind === "maskedRegion") {
        get().addMaskedRegion(entry.pageNumber, entry.bounds, entry.fill);
        set((s) => ({
          redoStack: s.redoStack.filter((e) => e.id !== entry.id),
          history: [entry, ...s.history].slice(0, MAX_HISTORY_ENTRIES),
        }));
        return;
      }

      const { fabricByPage } = get();
      const canvas = fabricByPage.get(entry.pageNumber);
      if (!canvas) return;

      await fabricHistoryRuntime.runSuppressedAsync(async () => {
        if (entry.action === "add") {
          // Re-add the object from its original snapshot.
          if (findObjectByHistoryId(canvas, entry.fabricObjectId)) return;
          const obj = await enlivenFabricObjectFromSnapshot(entry.snapshot);
          assignFabricHistoryId(obj);
          const d = (obj as { data?: { fabricHistoryId?: string } }).data;
          if (d) d.fabricHistoryId = entry.fabricObjectId;
          canvas.add(obj);
          canvas.bringObjectToFront(obj);
          canvas.requestRenderAll();
        } else if (entry.action === "delete") {
          // Re-delete the object that undo restored.
          const o = findObjectByHistoryId(canvas, entry.fabricObjectId);
          if (o) {
            canvas.remove(o);
            canvas.requestRenderAll();
          }
        } else if (entry.action === "modify" && entry.redoSnapshot) {
          // Re-apply the forward state captured at undo time.
          const o = findObjectByHistoryId(canvas, entry.fabricObjectId);
          if (!o) return;
          const fresh = await enlivenFabricObjectFromSnapshot(
            entry.redoSnapshot,
          );
          const idx = canvas.getObjects().indexOf(o);
          const wasActive = canvas.getActiveObject() === o;
          canvas.remove(o);
          o.dispose();
          const fd = (fresh as { data?: { fabricHistoryId?: string } }).data;
          if (fd) fd.fabricHistoryId = entry.fabricObjectId;
          if (idx >= 0) canvas.insertAt(idx, fresh);
          else canvas.add(fresh);
          if (wasActive) canvas.setActiveObject(fresh);
          fresh.setCoords();
          canvas.requestRenderAll();
        }
      });

      // Move the entry from redoStack back onto history.
      set((s) => ({
        redoStack: s.redoStack.filter((e) => e.id !== entry.id),
        history: [entry, ...s.history].slice(0, MAX_HISTORY_ENTRIES),
      }));
    },

    setCurrentView: (view) => set({ currentView: view }),

    setExportResult: (url, bytes, filename) => {
      const prev = get().exportedBlobUrl;
      revokeIfUrl(prev);
      set({
        exportedBlobUrl: url,
        exportedBytes: new Uint8Array(bytes),
        exportedFilename: filename,
      });
    },

    clearExportResult: () => {
      const prev = get().exportedBlobUrl;
      revokeIfUrl(prev);
      set({
        exportedBlobUrl: null,
        exportedBytes: null,
        exportedFilename: "",
      });
    },

    setIsExporting: (v) => set({ isExporting: v }),

    showToast: (message) => {
      set({ toastMessage: message });
      const t = message;
      setTimeout(() => {
        if (get().toastMessage === t) {
          set({ toastMessage: null });
        }
      }, 4200);
    },

    dismissToast: () => set({ toastMessage: null }),

    toggleTheme: () => {
      const next = get().theme === "light" ? "dark" : "light";
      set({ theme: next });
      applyThemeClass(next);
      persistTheme(next);
    },

    insertPage: async (afterPage) => {
      const { pdfSourceBytes, fabricByPage, pageOverlaySnapshots } = get();
      if (!pdfSourceBytes) return;

      // Flush live overlays into snapshots so images on the current page
      // survive the canvas disposal that happens during loadPdfFromBytes.
      const flushed = new Map(pageOverlaySnapshots);
      for (const [p, c] of fabricByPage.entries()) {
        const snap = capturePageOverlay(c);
        if (snap.objects.length > 0) flushed.set(p, snap);
        else flushed.delete(p);
      }

      const { PDFDocument, PageSizes } = await import("pdf-lib");
      const doc = await PDFDocument.load(pdfSourceBytes);
      doc.insertPage(afterPage, PageSizes.A4);
      const newBytes = await doc.save();

      const shift = (p: number) => (p > afterPage ? p + 1 : p);

      set((s) => ({
        formFields: s.formFields.map((f) => ({ ...f, page: shift(f.page) })),
        pdfLinks: s.pdfLinks.map((l) => ({ ...l, page: shift(l.page) })),
        comments: s.comments.map((c) => ({ ...c, page: shift(c.page) })),
        pageOverlaySnapshots: new Map(
          Array.from(flushed.entries()).map(([p, sn]) => [shift(p), sn]),
        ),
        pdfNativeTextByPage: new Map(
          Array.from(s.pdfNativeTextByPage.entries()).map(([p, d]) => [
            shift(p),
            d,
          ]),
        ),
      }));

      await get().loadPdfFromBytes(newBytes, get().pdfFileName, {
        keepState: true,
      });

      // loadPdfFromBytes resets currentPage to 1; navigate to the new page so
      // the user lands on what they just added instead of the first page.
      const insertedPageNum = afterPage + 1;
      get().requestScrollToPage(insertedPageNum);
      get().showToast(`Page ${insertedPageNum} added`);
    },

    deletePage: async (pageNum) => {
      const { pdfSourceBytes, totalPages, fabricByPage, pageOverlaySnapshots } =
        get();
      if (!pdfSourceBytes || totalPages <= 1) return;

      // Flush live overlays into snapshots before disposing canvases.
      const flushed = new Map(pageOverlaySnapshots);
      for (const [p, c] of fabricByPage.entries()) {
        const snap = capturePageOverlay(c);
        if (snap.objects.length > 0) flushed.set(p, snap);
        else flushed.delete(p);
      }

      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.load(pdfSourceBytes);
      doc.removePage(pageNum - 1);
      const newBytes = await doc.save();

      const shift = (p: number) => (p > pageNum ? p - 1 : p);
      const keep = (p: number) => p !== pageNum;

      set((s) => ({
        formFields: s.formFields
          .filter((f) => keep(f.page))
          .map((f) => ({ ...f, page: shift(f.page) })),
        pdfLinks: s.pdfLinks
          .filter((l) => keep(l.page))
          .map((l) => ({ ...l, page: shift(l.page) })),
        comments: s.comments
          .filter((c) => keep(c.page))
          .map((c) => ({ ...c, page: shift(c.page) })),
        pageOverlaySnapshots: new Map(
          Array.from(flushed.entries())
            .filter(([p]) => keep(p))
            .map(([p, sn]) => [shift(p), sn]),
        ),
        pdfNativeTextByPage: new Map(
          Array.from(s.pdfNativeTextByPage.entries())
            .filter(([p]) => keep(p))
            .map(([p, d]) => [shift(p), d]),
        ),
      }));

      await get().loadPdfFromBytes(newBytes, get().pdfFileName, {
        keepState: true,
      });
    },

    rotatePage: async (pageNum, deltaDegrees) => {
      const { pdfSourceBytes, fabricByPage, pageOverlaySnapshots } = get();
      if (!pdfSourceBytes) return;

      // Flush live overlays into snapshots before disposing canvases.
      const flushed = new Map(pageOverlaySnapshots);
      for (const [p, c] of fabricByPage.entries()) {
        const snap = capturePageOverlay(c);
        if (snap.objects.length > 0) flushed.set(p, snap);
        else flushed.delete(p);
      }

      const { PDFDocument, degrees } = await import("pdf-lib");
      const doc = await PDFDocument.load(pdfSourceBytes);
      const pageIdx = pageNum - 1;
      if (pageIdx < 0 || pageIdx >= doc.getPageCount()) return;
      const page = doc.getPage(pageIdx);
      const current = page.getRotation().angle;
      const next = (((current + deltaDegrees) % 360) + 360) % 360;
      page.setRotation(degrees(next));
      const newBytes = await doc.save();

      set({ pageOverlaySnapshots: flushed });
      await get().loadPdfFromBytes(newBytes, get().pdfFileName, {
        keepState: true,
      });
    },

    setTheme: (theme) => {
      set({ theme });
      applyThemeClass(theme);
      persistTheme(theme);
    },

    reset: async () => {
      const { pdf, fabricByPage } = get();
      await disposeAllFabricFromMap(fabricByPage);
      if (pdf) {
        await pdf.destroy();
      }
      const prevUrl = get().exportedBlobUrl;
      revokeIfUrl(prevUrl);
      set({
        pdf: null,
        pdfSourceBytes: null,
        pdfFileName: "",
        currentPage: 1,
        totalPages: 0,
        zoomLevel: getInitialZoom(),
        activeTool: "select",
        shapeVariant: "rectangle",
        annotateVariant: "highlight",
        freehandHighlightColor: "rgba(255, 235, 59, 0.45)",
        deleteImageMode: false,
        formFieldVariant: "text",
        formFields: [],
        selectedFormFieldId: null,
        pdfLinks: [],
        selectedPdfLinkId: null,
        comments: [],
        activeCommentId: null,
        commentPanelOpen: false,
        fabricByPage: new Map(),
        pageOverlaySnapshots: new Map(),
        pdfNativeTextByPage: new Map(),
        pendingImageInsert: null,
        pendingSignature: null,
        pendingTextInsert: null,
        savedSignatures: [],
        savedStamps: [],
        pendingStampInsert: null,
        history: [],
        redoStack: [],
        exportedBlobUrl: null,
        exportedBytes: null,
        exportedFilename: "",
        isExporting: false,
        currentView: "editor",
        toastMessage: null,
        maskedRegions: new Map(),
      });
    },
  }),
);

export type { HistoryEntry };
