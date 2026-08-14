import { Link } from "react-router-dom";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="footer-gradient flex flex-col items-center justify-between gap-6 px-6 py-14 sm:flex-row md:px-12">
      <div className="flex items-center text-white">
        <Logo height={40} accentColor="#b2d5e5" />
      </div>
      <div className="flex flex-wrap justify-center gap-8 text-[13px] text-white/70">
        <Link to="/privacy" className="transition-colors hover:text-white">
          Privacy
        </Link>
        <Link to="/terms" className="transition-colors hover:text-white">
          Terms
        </Link>
        <Link to="/about" className="transition-colors hover:text-white">
          About
        </Link>
      </div>
      <div className="text-[13px] text-white/50">
        &copy; {new Date().getFullYear()} Docket. Free forever.
      </div>
    </footer>
  );
}
