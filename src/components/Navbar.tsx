import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sun, Moon } from "lucide-react";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import { Logo } from "./Logo";

/* ===================================================================
   Shared PDF Upload Hook (Copied from LandingPage)
   =================================================================== */

function usePdfUpload() {
  const navigate = useNavigate();
  const loadFile = usePdfEditorStore((s) => s.loadFile);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === "application/pdf") {
      await loadFile(file);
      navigate("/editor");
    }
  };

  return { fileInputRef, handleUploadClick, handleFileChange };
}

const NAV_LINKS = [
  { label: "How it works", href: "/#how" },
  { label: "About", href: "/about", isRouter: true },
];

export function Navbar({ showActions = true }: { showActions?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const theme = usePdfEditorStore((s) => s.theme);
  const toggleTheme = usePdfEditorStore((s) => s.toggleTheme);
  const { fileInputRef, handleUploadClick, handleFileChange } = usePdfUpload();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between px-6 transition-all duration-300 md:px-12 ${
        showActions ? "py-5" : "py-3"
      } ${
        !showActions || scrolled
          ? "border-b border-border bg-bg/85 backdrop-blur-xl"
          : ""
      }`}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".pdf"
        className="hidden"
      />
      <Link to="/" className="flex items-center hover:opacity-90 transition-opacity">
        <Logo height={48} />
      </Link>

      <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-9 md:flex">
        {NAV_LINKS.map(({ label, href, isRouter }) => (
          <li key={label}>
            {isRouter ? (
              <Link
                to={href}
                className="text-sm text-muted transition-colors hover:text-text"
              >
                {label}
              </Link>
            ) : (
              <a
                href={href}
                className="text-sm text-muted transition-colors hover:text-text"
              >
                {label}
              </a>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:bg-surface-2 hover:text-text"
        >
          {theme === "light" ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </button>
        {showActions && (
          <button
            onClick={handleUploadClick}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            Start for free
          </button>
        )}
      </div>
    </nav>
  );
}
