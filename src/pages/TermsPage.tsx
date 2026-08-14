import { useEffect } from "react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { SEO } from "../components/SEO";

const SECTIONS = [
  { id: "acceptance", title: "Acceptance of these terms" },
  { id: "what-is-docket", title: "What Docket is" },
  { id: "eligibility", title: "Who can use Docket" },
  { id: "acceptable-use", title: "Acceptable use" },
  { id: "prohibited-use", title: "Prohibited use" },
  { id: "your-files", title: "Your files and content" },
  { id: "ip", title: "Intellectual property" },
  { id: "warranty", title: "No warranty" },
  { id: "liability", title: "Limitation of liability" },
  { id: "law", title: "Governing law" },
  { id: "changes", title: "Changes to these terms" },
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

export function TermsPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-dvh font-body text-text">
      <SEO
        title="Terms and Conditions"
        description="The terms and conditions for using Docket, the free browser-based PDF editor. Plain-English rules covering acceptable use, your files, and liability."
      />
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 pb-28 pt-32 md:px-12 md:pt-40">
        <div className="max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-[12px] font-medium text-muted">
            Last updated May 12, 2026
          </div>
          <h1 className="font-display text-[clamp(36px,5vw,60px)] font-semibold leading-[1.05] tracking-[-0.03em] text-text">
            Terms and Conditions
          </h1>
          <p className="mt-5 text-lg leading-[1.7] text-muted">
            The short version: your files are yours, Docket is free, and we
            expect you not to use it for anything illegal. The full version is
            below.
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
            <section id="acceptance" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Acceptance of these terms
              </h2>
              <p>
                By using Docket, you're agreeing to the rules below. If
                something here doesn't sit right with you, the simplest option
                is not to use the service.
              </p>
            </section>

            <section id="what-is-docket" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                What Docket is
              </h2>
              <p>
                Docket is a free PDF editor that runs entirely in your
                browser. There's no account to create and no server that
                stores your files. When you close the tab, that session is
                gone.
              </p>
            </section>

            <section id="eligibility" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Who can use Docket
              </h2>
              <p>
                You need to be at least 16 years old to use Docket. If you're
                using it on behalf of a company, you're confirming you have
                the authority to agree to these terms for that company.
              </p>
            </section>

            <section id="acceptable-use" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Acceptable use
              </h2>
              <p>
                You can use Docket to edit, annotate, sign, merge, split, and
                convert PDF files for personal or business purposes, free of
                charge, for as long as you'd like.
              </p>
            </section>

            <section id="prohibited-use" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Prohibited use
              </h2>
              <p>You agree not to use Docket to:</p>
              <ul className="mt-3 list-disc space-y-2 pl-6">
                <li>Break the law that applies to you.</li>
                <li>
                  Create or alter a document intended to deceive, forge, or
                  defraud someone.
                </li>
                <li>
                  Try to interfere with, reverse-engineer, or disrupt the
                  service.
                </li>
                <li>
                  Scrape or bulk-automate the service in a way that degrades
                  it for other people.
                </li>
              </ul>
            </section>

            <section id="your-files" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Your files and content
              </h2>
              <p>
                Everything you open and edit stays in your browser. Docket
                never claims ownership of your files, and since nothing is
                uploaded to a server, we're never in a position to read, sell,
                or share them.
              </p>
            </section>

            <section id="ip" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Intellectual property
              </h2>
              <p>
                The Docket name, logo, design, and code belong to the people
                who built it. You're welcome to use the app itself, but
                copying the product or its branding to build a competing
                service isn't allowed.
              </p>
            </section>

            <section id="warranty" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                No warranty
              </h2>
              <p>
                Docket is provided as-is. We work to keep it accurate and
                reliable, but we can't promise it will be perfect,
                uninterrupted, or error-free, and we're not responsible for
                how you use the files it produces.
              </p>
            </section>

            <section id="liability" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Limitation of liability
              </h2>
              <p>
                To the extent the law allows it, Docket and the people who
                build it aren't liable for indirect damages, lost data, or
                lost business arising from your use of the service. Since
                Docket is free, our liability to you is limited to $0.
              </p>
            </section>

            <section id="law" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Governing law
              </h2>
              <p>
                These terms are governed by the laws of Pakistan, and any
                dispute would be handled in the courts of Lahore, Pakistan. If
                you're a consumer in the European Union, your local
                consumer-protection rights still apply.
              </p>
            </section>

            <section id="changes" className="scroll-mt-28">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-[-0.01em] text-text">
                Changes to these terms
              </h2>
              <p>
                We may update these terms occasionally. When we do, we'll
                update the date at the top of this page. Continuing to use
                Docket after a change means you accept the new terms.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
