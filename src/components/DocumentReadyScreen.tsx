import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  FileWarning,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import { Button } from "./ui/Button";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export function DocumentReadyScreen() {
  const exportedBlobUrl = usePdfEditorStore((s) => s.exportedBlobUrl);
  const exportedFilename = usePdfEditorStore((s) => s.exportedFilename);
  const pdfFileName = usePdfEditorStore((s) => s.pdfFileName);
  const setCurrentView = usePdfEditorStore((s) => s.setCurrentView);
  const showToast = usePdfEditorStore((s) => s.showToast);
  const clearExportResult = usePdfEditorStore((s) => s.clearExportResult);
  const reset = usePdfEditorStore((s) => s.reset);
  const loadBlankA4 = usePdfEditorStore((s) => s.loadBlankA4);

  const [previewFailed, setPreviewFailed] = useState(false);
  const previewLoadedRef = useRef(false);

  const displayName = exportedFilename || pdfFileName || "document.pdf";

  useEffect(() => {
    if (!exportedBlobUrl) return;
    previewLoadedRef.current = false;
    const raf = window.requestAnimationFrame(() => setPreviewFailed(false));
    const t = window.setTimeout(() => {
      if (!previewLoadedRef.current) {
        setPreviewFailed(true);
      }
    }, 2000);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [exportedBlobUrl]);

  const triggerDownload = (pdfa = false) => {
    if (pdfa) {
      showToast("PDF/A export is not available yet.");
      return;
    }
    const url = exportedBlobUrl;
    if (!url) {
      showToast("No exported file available.");
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = exportedFilename || "document.pdf";
    a.click();
  };

  const handlePrint = () => {
    const url = exportedBlobUrl;
    if (!url) {
      showToast("No exported file to print.");
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    Object.assign(iframe.style, {
      position: "fixed",
      right: "0",
      bottom: "0",
      width: "0",
      height: "0",
      border: "none",
    });
    iframe.src = url;
    iframe.onload = () => {
      const w = iframe.contentWindow;
      if (w) {
        w.focus();
        w.print();
      }
      window.setTimeout(() => iframe.remove(), 60_000);
    };
    document.body.appendChild(iframe);
  };

  const backToEditor = () => {
    setCurrentView("editor");
  };

  const startOver = async () => {
    clearExportResult();
    await reset();
    await loadBlankA4();
    setCurrentView("editor");
  };

  const deleteFiles = async () => {
    if (
      !window.confirm(
        "Delete this document and all edits? This cannot be undone.",
      )
    ) {
      return;
    }
    await startOver();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface-2 text-text selection:bg-accent/10">
      <Navbar />

      {/* ─── Sub-header with Back Button ─── */}
      <div className="mt-[76px] border-b border-border bg-surface/50 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={backToEditor}
              className="group flex h-9 w-9 items-center justify-center rounded-lg border border-border transition-all hover:bg-surface-2 active:scale-95"
              aria-label="Back to editor"
            >
              <ArrowLeft className="h-4 w-4 text-muted transition-colors group-hover:text-text" />
            </button>
            <span className="text-sm font-medium text-muted">Back to Editor</span>
          </div>

          <div className="hidden sm:flex items-center gap-2 rounded-full border border-success/20 bg-success/5 px-3 py-1 text-[13px] font-medium text-success">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
            Document processed successfully
          </div>
        </div>
      </div>

      {/* ─── Content ─── */}
      <div className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
          {/* Main area: Preview & Success Info */}
          <main className="min-w-0 animate-fade-in space-y-8">
            {/* Centered Success Message */}
            <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 text-success">
                <CheckCircle2 className="h-7 w-7" strokeWidth={2.5} />
              </div>
              <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-text sm:text-4xl">
                Your document is <span className="text-accent">ready!</span>
              </h1>
              <p className="mt-3 max-w-lg text-lg font-light leading-relaxed text-muted">
                We've processed{" "}
                <span className="font-medium text-text">"{displayName}"</span>.
                Everything looks great and it's ready for you to use.
              </p>
            </div>

            {/* Preview Case */}
            <div className="group relative overflow-hidden rounded-panel border border-border bg-surface shadow-lg transition-colors hover:border-ring">
              <div className="flex items-center justify-between border-b border-border bg-surface-2/50 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-accent" strokeWidth={1.75} />
                  <span className="text-sm font-semibold tracking-[-0.01em] text-text">
                    Live Preview
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handlePrint}
                    className="text-[13px] font-medium text-muted transition-colors hover:text-accent"
                  >
                    Print
                  </button>
                </div>
              </div>

              <div className="relative min-h-[500px] bg-surface-2">
                {exportedBlobUrl ? (
                  <>
                    {previewFailed ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
                        <FileWarning
                          className="mb-4 h-10 w-10 text-placeholder"
                          strokeWidth={1.5}
                        />
                        <p className="max-w-[240px] text-sm text-muted">
                          Preview generation failed, but your download is ready.
                          Wait for few more seconds or click download.
                        </p>
                      </div>
                    ) : null}
                    <iframe
                      title="Exported PDF preview"
                      src={exportedBlobUrl}
                      className={`absolute inset-0 h-full w-full ${previewFailed ? "invisible" : ""}`}
                      onLoad={() => {
                        previewLoadedRef.current = true;
                        setPreviewFailed(false);
                      }}
                    />
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                  </div>
                )}
              </div>
            </div>
          </main>

          {/* Sidebar: Actions */}
          <aside className="animate-fade-in-up space-y-6">
            <div className="rounded-panel border border-border bg-surface p-6 shadow-md">
              <h2 className="mb-5 font-display text-sm font-semibold uppercase tracking-widest text-placeholder">
                Get your file
              </h2>

              <div className="space-y-4">
                {/* BIG PROMINENT DOWNLOAD */}
                <div className="relative flex flex-col gap-2">
                  <div className="group relative flex overflow-hidden rounded-xl bg-accent shadow-md transition-colors">
                    <button
                      type="button"
                      onClick={() => triggerDownload(false)}
                      className="flex flex-1 items-center justify-center gap-3 py-4 font-display text-lg font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
                    >
                      <Download className="h-6 w-6" strokeWidth={2.5} />
                      Download PDF
                    </button>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  className="w-full py-3.5"
                  onClick={handlePrint}
                >
                  <Printer className="h-4 w-4" />
                  Print Document
                </Button>
              </div>

              <div className="mt-8 border-t border-border pt-8">
                <h3 className="mb-4 font-display text-xs font-semibold uppercase tracking-widest text-placeholder">
                  Next steps
                </h3>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={backToEditor}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to editing
                  </button>
                  <button
                    type="button"
                    onClick={() => void startOver()}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Start over
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteFiles()}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive/70 transition-colors hover:bg-destructive/5 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete all files
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
}
