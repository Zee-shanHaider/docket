import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Upload,
  Zap,
} from "lucide-react";
import { usePdfEditorStore } from "../store/pdfEditorStore";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { SEO } from "../components/SEO";

/* ===================================================================
   Reveal wrapper — IntersectionObserver driven
   =================================================================== */

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.unobserve(el);
        }
      },
      { threshold: 0.12 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-section ${visible ? "visible" : ""} ${className}`}
      style={delay ? { transitionDelay: `${delay}s` } : undefined}
    >
      {children}
    </div>
  );
}

/* ===================================================================
   Shared PDF Upload Hook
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

/* ===================================================================
   Hero — a document mid-edit, not a fake browser window
   =================================================================== */

function EditingDocument() {
  return (
    <div className="relative mx-auto w-full max-w-[480px]">
      <div className="absolute -right-4 -top-4 h-full w-full rounded-[28px] bg-accent/20" />
      <div className="relative -rotate-2 rounded-[28px] border border-border bg-white p-10 shadow-lg sm:p-12">
        <div className="mb-7 h-3 w-[58%] rounded-full bg-[#e2e2e2]" />
        <div className="mb-3 h-2.5 w-[94%] rounded-full bg-[#ececec]" />
        <div className="mb-3 h-2.5 w-[88%] rounded-full bg-[#ececec]" />
        <div className="relative mb-3 flex items-center gap-1">
          <span className="h-2.5 w-[72%] rounded-full bg-accent/30" />
          <span className="h-4 w-[2px] animate-cursor-blink bg-accent" />
        </div>
        <div className="mb-3 h-2.5 w-[91%] rounded-full bg-[#ececec]" />
        <div className="mb-3 h-2.5 w-[66%] rounded-full bg-[#ececec]" />
        <div className="h-2.5 w-[80%] rounded-full bg-[#ececec]" />

        <div className="absolute -right-5 top-16 flex items-center gap-1.5 whitespace-nowrap rounded-full bg-accent px-3.5 py-2 text-[13px] font-medium text-accent-foreground shadow-md">
          <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
          Editing live
        </div>
      </div>
    </div>
  );
}

function HeroSection() {
  const { fileInputRef, handleUploadClick, handleFileChange } = usePdfUpload();

  return (
    <section className="relative overflow-hidden px-6 pb-28 pt-[128px] md:pb-40 md:pt-[152px]">
      <SEO
        title="Free Online PDF Editor"
        description="Edit PDF text, sign, annotate, merge, and convert PDFs online for free, directly in your browser. No signup, no file uploads, no watermark."
        schema={[
          {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Docket",
            operatingSystem: "Web",
            applicationCategory: "OfficeApplication",
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: "USD",
            },
            description:
              "Docket is a free PDF editor that runs entirely in your browser. Edit text, annotate, sign, merge, and convert PDFs with no signup and no uploads.",
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ_ITEMS.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.a,
              },
            })),
          },
        ]}
      />
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".pdf"
        className="hidden"
      />
      <div className="hero-surface pointer-events-none absolute inset-0 z-0" />

      <div className="relative z-10 mx-auto grid max-w-[1280px] items-center gap-16 md:grid-cols-2 md:gap-12">
        <div className="text-center md:text-left">
          <h1 className="animate-fade-up-d1 font-display text-[clamp(56px,8vw,96px)] font-bold leading-[0.98] tracking-[-0.04em] text-text">
            Your PDF.
            <br />
            <span className="text-accent">Actually</span> editable.
          </h1>

          <p className="mx-auto mt-7 max-w-[440px] animate-fade-up-d2 text-xl leading-[1.6] text-muted md:mx-0">
            Docket edits the real text, images, and signatures in your PDF,
            right in your browser. No uploads, no signup, no waiting.
          </p>

          <div className="mt-9 flex animate-fade-up-d3 flex-col items-center gap-4 md:items-start">
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <button
                onClick={handleUploadClick}
                className="flex items-center gap-2 rounded-lg bg-accent px-7 py-3.5 text-base font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                <Upload className="h-4 w-4" strokeWidth={2} /> Upload PDF
              </button>
              <Link to="/editor?action=blank">
                <button className="border-b border-transparent pb-0.5 text-sm font-medium text-muted transition-colors hover:border-muted hover:text-text">
                  or start with a blank page
                </button>
              </Link>
            </div>
          </div>

          <div className="mt-8 flex animate-fade-up-d4 flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-placeholder md:justify-start">
            {["No signup needed", "Works in browser", "100% free"].map(
              (item) => (
                <span key={item} className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-success" strokeWidth={2.5} />
                  {item}
                </span>
              ),
            )}
          </div>
        </div>

        <div className="animate-fade-up-d5">
          <EditingDocument />
        </div>
      </div>
    </section>
  );
}

/* ===================================================================
   Marquee Feature Strip
   =================================================================== */

const MARQUEE_ITEMS = [
  "Edit Text",
  "Add Images",
  "E-Sign Documents",
  "Merge PDFs",
  "Split Pages",
  "Compress Files",
  "Annotate & Comment",
  "Convert to Word",
  "Password Protect",
  "Rotate & Crop",
  "Fill Forms",
  "Redact Text",
];

function MarqueeStrip() {
  const doubled = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

  return (
    <div className="overflow-hidden border-y border-border py-8">
      <div className="flex w-max animate-marquee">
        {doubled.map((item, i) => (
          <div
            key={i}
            className="flex items-center gap-3 whitespace-nowrap px-9 font-display text-sm font-medium tracking-wide text-muted"
          >
            <span className="h-1 w-1 rounded-full bg-accent" />
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ===================================================================
   How It Works
   =================================================================== */

function StepUploadDemo() {
  return (
    <div className="relative flex h-[190px] items-center justify-center overflow-hidden rounded-panel border border-dashed border-ring bg-bg-elevated">
      <div className="absolute h-[72px] w-[54px] -translate-x-5 -translate-y-1 -rotate-[10deg] rounded-md border border-border bg-surface shadow-sm" />
      <div className="absolute flex h-[72px] w-[54px] translate-x-4 translate-y-2 rotate-[7deg] flex-col gap-1.5 rounded-md border border-border bg-surface p-2.5 shadow-md">
        <div className="h-1 w-[70%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
        <div className="h-1 w-[85%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
        <div className="h-1 w-[55%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
      </div>
      <div className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md">
        <Upload className="h-4 w-4" strokeWidth={2.25} />
      </div>
    </div>
  );
}

function StepEditDemo() {
  return (
    <div className="relative flex h-[190px] flex-col justify-center gap-3 overflow-hidden rounded-panel border border-border bg-bg-elevated px-9">
      <div className="h-2.5 w-[78%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
      <div className="flex items-center gap-1">
        <span className="h-2.5 w-[58%] rounded-full bg-accent/30" />
        <span className="h-4 w-[2px] animate-cursor-blink bg-accent" />
      </div>
      <div className="h-2.5 w-[68%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
      <div className="h-2.5 w-[45%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
      <div className="absolute right-5 top-5 flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1.5 text-[11px] font-medium text-accent-foreground shadow-sm">
        <Pencil className="h-2.5 w-2.5" strokeWidth={2.5} /> editing
      </div>
    </div>
  );
}

function StepShareDemo() {
  return (
    <div className="relative flex h-[190px] items-center justify-center overflow-hidden rounded-panel border border-border bg-bg-elevated">
      <div className="relative flex h-[92px] w-[70px] flex-col gap-2 rounded-md border border-border bg-surface p-3 shadow-md">
        <div className="h-1.5 w-[75%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
        <div className="h-1.5 w-[55%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
        <div className="h-1.5 w-[65%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
        <div className="h-1.5 w-[40%] rounded-full bg-[#e2e2e2] dark:bg-white/10" />
        <div className="absolute -bottom-3 -right-3 flex h-9 w-9 items-center justify-center rounded-full bg-success text-white shadow-md">
          <Check className="h-4 w-4" strokeWidth={3} />
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  {
    num: "01",
    title: "Upload your PDF",
    desc: "Drag and drop your file, click to browse, or paste a URL. We support PDFs up to 500MB.",
    Demo: StepUploadDemo,
  },
  {
    num: "02",
    title: "Edit with powerful tools",
    desc: "Edit text, add annotations, merge, compress, sign, and more. Everything works right in your browser.",
    Demo: StepEditDemo,
  },
  {
    num: "03",
    title: "Download or share",
    desc: "Download your finished PDF instantly or share it with a secure, expiring link. Zero watermarks. Always.",
    Demo: StepShareDemo,
  },
];

function HowItWorks() {
  return (
    <section id="how" className="border-t border-border bg-surface">
      <div className="mx-auto max-w-[1120px] px-6 py-24 md:px-12 md:py-32">
        <Reveal>
          <h2 className="font-display text-[clamp(32px,4.5vw,52px)] font-semibold leading-[1.08] tracking-[-0.03em] text-text">
            Three steps. That's it.
          </h2>
        </Reveal>

        <Reveal>
          <div className="mt-16 grid grid-cols-1 gap-y-10 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-start md:gap-x-4 lg:gap-x-8">
            {STEPS.map((step, i) => (
              <Fragment key={step.num}>
                <div className="min-w-0">
                  <step.Demo />
                  <div className="mt-6 font-display text-[13px] font-semibold tracking-[0.04em] text-accent">
                    STEP {step.num}
                  </div>
                  <h3 className="mt-1.5 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.6] text-muted">
                    {step.desc}
                  </p>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="hidden items-center justify-center pt-[84px] md:flex">
                    <ArrowRight className="h-5 w-5 text-placeholder" strokeWidth={1.75} />
                  </div>
                )}
              </Fragment>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ===================================================================
   FAQ
   =================================================================== */

const FAQ_ITEMS = [
  {
    q: "How do I edit text in a PDF online?",
    a: "Open your PDF in Docket and click directly on any line of text. It becomes editable in place, so you can retype it, change the font, resize it, or recolor it, the same as editing a text box. There's no need to convert the file to Word first.",
  },
  {
    q: "Is Docket actually free, or is there a paid plan?",
    a: "Docket is free, full stop. There's no premium tier, no usage limit, and no watermark added to your export. The free version is the only version.",
  },
  {
    q: "Do I need to create an account to use Docket?",
    a: "No. Open the site, upload a PDF, and start editing. There's no signup form and nothing to remember a password for.",
  },
  {
    q: "Is it safe to edit sensitive or confidential PDFs in Docket?",
    a: "Yes. Your file is opened and edited entirely inside your browser, it's never uploaded to a server. That means there's no upload for anyone to intercept and no copy of your document sitting on a server somewhere.",
  },
  {
    q: "Can I sign a PDF in Docket?",
    a: "Yes. Draw your signature with a mouse or your finger, type it in a script font, or upload an image of your signature, then place it anywhere on the page.",
  },
  {
    q: "Does Docket work on phones and tablets?",
    a: "Yes. Docket runs in any modern browser, including on iOS and Android, so you can edit a PDF from your phone without installing an app.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border py-5 first:pt-0 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-6 text-left"
      >
        <span className="font-display text-[17px] font-semibold tracking-[-0.01em] text-text">
          {q}
        </span>
        <Plus
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-45" : ""}`}
          strokeWidth={2}
        />
      </button>
      {open && (
        <p className="mt-3 max-w-2xl text-[15px] leading-[1.7] text-muted">
          {a}
        </p>
      )}
    </div>
  );
}

function FaqSection() {
  return (
    <section id="faq" className="border-t border-border bg-surface">
      <div className="mx-auto max-w-[820px] px-6 py-24 md:px-12 md:py-32">
        <h2 className="font-display text-[clamp(32px,4.5vw,52px)] font-semibold leading-[1.08] tracking-[-0.03em] text-text">
          Questions, answered.
        </h2>
        <div className="mt-10">
          {FAQ_ITEMS.map((item) => (
            <FaqItem key={item.q} {...item} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===================================================================
   CTA
   =================================================================== */

function CTASection() {
  const { fileInputRef, handleUploadClick, handleFileChange } = usePdfUpload();

  return (
    <section className="relative overflow-hidden border-t border-border px-6 py-24 text-center md:px-12 md:py-32">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".pdf"
        className="hidden"
      />
      <div className="relative z-10">
        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-3.5 py-1.5 text-[13px] font-medium text-success">
          <Zap className="h-3.5 w-3.5" strokeWidth={2.5} /> Free forever
        </div>
        <h2 className="font-display text-[clamp(38px,6vw,64px)] font-semibold leading-[1.02] tracking-[-0.03em] text-text">
          Stop paying for
          <br />
          PDF software.
        </h2>
        <p className="mt-5 text-lg text-muted">
          Everything you need. Free. In your browser. Right now.
        </p>
        <button
          onClick={handleUploadClick}
          className="mt-11 inline-flex items-center gap-2 rounded-lg bg-accent px-9 py-4 text-base font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          Upload PDF <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
    </section>
  );
}

/* ===================================================================
   Page
   =================================================================== */

export function LandingPage() {
  return (
    <div className="min-h-dvh font-body text-text">
      <Navbar />
      <main>
        <HeroSection />
        <MarqueeStrip />
        <HowItWorks />
        <FaqSection />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
