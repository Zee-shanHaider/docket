import { useEffect } from "react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { SEO } from "../components/SEO";

const SECTIONS = [
  { id: "overview", title: "Overview" },
  { id: "no-upload", title: "Your files never leave your browser" },
  { id: "information", title: "Information we collect" },
  { id: "cookies", title: "Cookies" },
  { id: "third-parties", title: "Third parties" },
  { id: "children", title: "Children's privacy" },
  { id: "rights", title: "Your rights over your data" },
  { id: "security", title: "Security" },
  { id: "changes", title: "Changes to this policy" },
];

function TocLink({ id, title }: { id: string; title: string }) {
  return (
    <a
      href={`#${id}`}
      className="block border-l-2 border-transparent py-1.5 pl-4 text-[13px] text-muted transition-colors hover:border-ring hover:text-text"
    >
      {title}
    </a>
  );
}

export function PrivacyPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-dvh font-body text-text">
      <SEO
        title="Privacy Policy"
        description="How Docket handles your data. Your PDFs are edited entirely in your browser and never uploaded to a server, so there's very little for a privacy policy to cover."
      />
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 pb-28 pt-32 md:px-12 md:pt-40">
        <div className="max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-[12px] font-medium text-muted">
            Last updated April 29, 2026
          </div>
          <h1 className="font-display text-[clamp(36px,5vw,60px)] font-semibold leading-[1.05] tracking-[-0.03em] text-text">
            Privacy Policy
          </h1>
          <p className="mt-5 text-lg leading-[1.7] text-muted">
            The short version: your PDF never leaves your browser, so there's
            very little of yours for us to protect, sell, or lose in the first
            place.
          </p>
        </div>

        <div className="mt-16 grid gap-12 md:grid-cols-[220px_1fr] md:gap-16">
          <nav className="hidden md:block">
            <div className="sticky top-28">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-placeholder">
                On this page
              </div>
              {SECTIONS.map((s) => (
                <TocLink key={s.id} {...s} />
              ))}
            </div>
          </nav>

          <div className="max-w-2xl space-y-14 text-[16px] leading-[1.75] text-muted">
            <section id="overview" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Overview
              </h2>
              <p>
                Docket edits PDFs entirely inside your browser. There's no
                upload step, no account, and no server that ever sees the
                contents of your file. This page explains the little data we
                do collect, and why there isn't much of it.
              </p>
            </section>

            <section id="no-upload" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Your files never leave your browser
              </h2>
              <p>
                When you open a PDF in Docket, it's read, rendered, and edited
                using your browser's own memory. Nothing is uploaded to a
                server, which means we're never in a position to read, store,
                sell, or lose your documents. Close the tab, and that session
                is gone.
              </p>
            </section>

            <section id="information" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Information we collect
              </h2>
              <p>
                Docket doesn't have accounts, so we don't collect names,
                emails, or passwords. When you visit the site, basic technical
                information gets recorded, like your general region, browser
                type, and device type, the same way most websites work. We use
                a lightweight analytics tool to understand which pages and
                tools get used, in aggregate. None of this is tied to a
                personal identity, and none of it includes anything about the
                documents you edit.
              </p>
            </section>

            <section id="cookies" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Cookies
              </h2>
              <p>
                Docket uses a small number of cookies to remember basic
                preferences, like whether you prefer the light or dark theme.
                We don't use cookies to track you across other websites or to
                serve ads.
              </p>
            </section>

            <section id="third-parties" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Third parties
              </h2>
              <p>
                We rely on a hosting provider to serve the website and a
                lightweight analytics service to understand aggregate usage.
                Since there's no file upload and no account system, there's no
                payment processor or file-storage provider involved at all.
              </p>
            </section>

            <section id="children" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Children's privacy
              </h2>
              <p>
                Docket isn't directed at children under 13. Because we don't
                collect accounts or personal profiles, we have no practical
                way to knowingly gather information from children in the
                first place.
              </p>
            </section>

            <section id="rights" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Your rights over your data
              </h2>
              <p>
                Because Docket doesn't hold accounts, file contents, or
                persistent personal profiles, there's very little data tied
                to you to request, correct, or delete. If you're in the EU,
                the UK, or California, the rights granted under GDPR and the
                CCPA still apply to whatever limited technical data is
                described above.
              </p>
            </section>

            <section id="security" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Security
              </h2>
              <p>
                All traffic between your browser and our servers is
                encrypted over HTTPS. Since your files are never transmitted
                in the first place, there's nothing about them in transit to
                intercept.
              </p>
            </section>

            <section id="changes" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Changes to this policy
              </h2>
              <p>
                If we make a meaningful change to this policy, we'll update
                the date at the top of this page.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
