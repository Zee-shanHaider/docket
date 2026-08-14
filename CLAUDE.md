# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

PDFPro — a fully client-side, browser-based PDF editor (no backend). React 19 + TypeScript + Vite + Tailwind v4. Loads a PDF, lets the user edit native text, annotate, draw, add images/signatures/stamps/form-fields/links/comments, and exports a real edited PDF — all in the browser.

## Commands

Package manager is **pnpm** (see `pnpm-lock.yaml`).

- `pnpm dev` — start the Vite dev server
- `pnpm build` — typecheck (`tsc -b`) then production build
- `pnpm lint` — ESLint over the repo
- `pnpm preview` — serve the production build

There is **no test framework configured** — do not assume `pnpm test` exists.

## The three big libraries (and why each exists)

- **pdf.js (`pdfjs-dist`)** — *reading/rendering only*. Renders each page to a bitmap, extracts text runs, image regions, and operator lists. The worker is wired in `src/lib/setupPdfjs.ts`, which `main.tsx` imports before anything else.
- **Fabric.js (`fabric` v7)** — the interactive overlay canvas. Every user edit (shapes, text boxes, images, form fields, links, annotations) is a Fabric object.
- **pdf-lib** — *writing only*. Used at export and for page operations (insert/delete/rotate). Operates on the original PDF bytes, never on the rendered bitmap.

## Per-page layered rendering (the core mental model)

`src/components/PDFPage.tsx` (~1300 lines) is the heart of the app. Each page stacks three DOM layers:

1. **PDF raster `<canvas>` (z-10)** — pdf.js draws the page bitmap here at `rasterScale` (= `devicePixelRatio`, capped at 3) for HiDPI sharpness.
2. **Mask `<canvas>` (z-15)** — white-out layer (`paintPdfTextMaskLayer`) that hides native PDF text/images the user has edited or deleted, so the Fabric replacement shows instead of the original underneath.
3. **Fabric `<canvas>` (z-20)** — all interactive user edits. Created with `enableRetinaScaling: true` and `config.devicePixelRatio` set to the same capped `rasterScale`, so its backing store matches the bitmap's pixel density (edited text stays crisp on HiDPI/mobile) while scene coords remain logical CSS px.

`PDFViewer.tsx` renders every page in one vertical scroll list and uses an `IntersectionObserver` to set `currentPage`. A page's Fabric canvas exists only while that page is mounted/visible.

## State: one Zustand store

Everything lives in `src/store/pdfEditorStore.ts`. Key fields and the non-obvious reasons they exist:

- `pdf` (pdf.js proxy) **and** `pdfSourceBytes` (Uint8Array for pdf-lib) are kept in parallel. Two copies of the bytes are made on load because pdf.js detaches/transfers its buffer.
- `fabricByPage: Map<number, Canvas>` — live canvases for currently-mounted pages only.
- `pageOverlaySnapshots` — serialized Fabric overlay per page, the backing store for pages that aren't mounted. **At export and during page ops, a live canvas wins over its snapshot; off-screen pages fall back to the snapshot.** This is why insert/delete/rotate must flush live canvases into snapshots before reloading.
- `pdfNativeTextByPage: Map<page, Map<runId, state>>` — edits to *native* PDF text runs. Survives canvas rebuilds (e.g. zoom changes recreate the Fabric canvas).
- `maskedRegions: Map<page, {bounds, fill}[]>` — what the mask layer whites out (original bounds of edited native text, deleted embedded images).
- `formFields`, `pdfLinks`, `comments` — stored as **normalized 0–1 geometry** relative to page size, materialized into Fabric objects on render so they survive zoom.
- `history` / `redoStack` — custom undo/redo (see below).

State the store does NOT hold visually: form fields, links, and native-text edits are re-materialized onto each freshly created Fabric canvas inside the PDFPage mount effect.

## Native-text editing (the signature feature)

Clicking/double-clicking native PDF text (in `PDFPage.tsx`): hit-test the text item via tight bounds (`pdfTextItemToTightPdfBounds`) → **pixel-sample** the rendered bitmap (`pdfPixelSampling.ts`) to reconcile the true foreground/background color (operator-list color extraction is unreliable) → add a `maskedRegion` over the original → create an editable Fabric `IText` in its place tagged `data.pdfTextSource`. Edits persist to `pdfNativeTextByPage` via `pdfNativeTextPersistence.ts`.

## Tools

Single `activeTool` in the store (`select | text | whiteout | shapes | annotate | draw | links | forms`, plus sub-variants). `src/lib/fabricCanvasTools.ts` is the pointer-event dispatcher; `applyCanvasToolMode` flips the canvas between selection mode and drawing/box-drag modes per tool.

## History / undo-redo

`src/lib/attachFabricHistoryToCanvas.ts` records user edits by listening to Fabric events (`object:added/modified/removed`, `before:transform`, IText `editing:entered/exited`). Entries are either `kind: "fabric"` (serialized object snapshots) or `kind: "maskedRegion"` (image deletions).

**Critical invariant:** any *programmatic* canvas mutation (restoring snapshots, applying overrides, revert/redo) must run inside `fabricHistoryRuntime.runSuppressed()` / `runSuppressedAsync()` or it will be wrongly recorded as a user action. Fabric objects carry a `data` bag (`fabricHistoryId`, `pdfTextSource`, `runId`, `tool`, form/link ids) used to classify them for history and export.

## Export pipeline

`src/lib/pdfExportPipeline.ts` → `runFullPdfExport`. It loads the **original bytes** into pdf-lib and then **redraws each Fabric overlay object as vector PDF content** (`pdfExportFabricOverlays.ts`) — it does *not* paste a rasterized screenshot of the canvas. It embeds standard fonts, bakes in masked regions and native-text edits, and applies AcroForm fields + link annotations (`pdfFormExport.ts`, `pdfLinkExport.ts`). Characters the standard fonts can't encode are rasterized as a fallback.

## Page operations (insert / delete / rotate)

In the store, these edit `pdfSourceBytes` with pdf-lib, then call `loadPdfFromBytes(..., { keepState: true })`. Each must: (1) flush live Fabric canvases into `pageOverlaySnapshots` first (reload disposes all canvases), and (2) shift the page numbers of every per-page map (`formFields`, `pdfLinks`, `comments`, snapshots, native text). `loadPdfFromBytes` also calls `clearPageCache()` because `pdfCache` is keyed by page number only — stale geometry would otherwise leak onto renumbered pages.

## Coordinate systems (frequent source of bugs)

Five coordinate spaces are in play; conversions are the usual cause of misalignment:

- **PDF points** — pdf-lib, origin bottom-left.
- **pdf.js viewport pixels** — origin top-left, scaled by `scale`.
- **Fabric scene coords** — logical CSS px; equal to viewport px. Fabric runs with `enableRetinaScaling: true`, which only upscales the backing store — scene coords (`getWidth()`/`getHeight()`, object `left`/`top`, `getScenePoint`) stay logical.
- **Raster bitmap pixels** — viewport px × `rasterScale`; only this space is correct for sampling the PDF `<canvas>` bitmap.
- **Normalized 0–1** — how form fields/links/comments are stored so they're zoom-independent.

Helpers: `viewport.convertToPdfPoint`, `pdfBoundsToViewportRect`, `pdfTextItemToTightPdfBounds` (`pdfTextGeometry.ts`), `fabricRectToPdf` (in `pdfExportFabricOverlays.ts`).

## Gotchas

- **HiDPI.** Both the PDF bitmap canvas (via `rasterScale`) and the Fabric overlay (via `enableRetinaScaling: true` + `config.devicePixelRatio = rasterScale`) upscale their backing stores to device pixel density, capped at 3. When sampling pixels from the PDF canvas, multiply logical rects by `rasterScaleRef.current`. Fabric retina scaling only affects the backing store, not scene coords, so sampling (which reads the PDF canvas) and the vector export pipeline are unaffected.
- **StrictMode double-invokes effects.** The PDFPage mount effect guards async work with an `AbortController`.
- ESLint config (`eslint.config.js`) is *not* type-aware. Type errors surface only via `tsc` / `pnpm build`.
- Routing (`App.tsx`): `/` (landing), `/editor`, `/about`, `/terms`, `/privacy`. The editor auto-loads a blank A4 page when no document is present.
