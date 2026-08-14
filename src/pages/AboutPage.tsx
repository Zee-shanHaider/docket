import { useEffect } from "react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { SEO } from "../components/SEO";

const FACTS = [
  { value: "$0", label: "Price, forever" },
  { value: "0", label: "Sign-ups required" },
  { value: "0", label: "Files ever uploaded" },
];

export function AboutPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-dvh font-body text-text">
      <SEO
        title="About Docket"
        description="Docket is a free, browser-based PDF editor with no accounts, no paid tiers, and no file uploads. Here's why we built it and how it stays free."
      />
      <Navbar />

      <main className="mx-auto max-w-3xl px-6 pb-28 pt-32 md:pt-40">
        <h1 className="font-display text-[clamp(36px,5.5vw,60px)] font-semibold leading-[1.05] tracking-[-0.03em] text-text">
          About <span className="text-accent">Docket</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-[1.7] text-muted">
          A PDF editor that runs entirely in your browser, stays free, and
          doesn't ask you to sign up first.
        </p>

        <div className="mt-12 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-panel border border-border bg-surface">
          {FACTS.map((f) => (
            <div key={f.label} className="px-4 py-7 text-center">
              <div className="font-display text-3xl font-semibold tracking-[-0.03em] text-text md:text-4xl">
                {f.value}
              </div>
              <div className="mt-1.5 text-[13px] text-muted">{f.label}</div>
            </div>
          ))}
        </div>

        <div className="mt-16 max-w-none space-y-14 text-lg leading-[1.75] text-muted">
          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              We built this because PDFs were a pain
            </h2>
            <p>
              Most people just need to edit a PDF fast: add a signature, fix a
              typo, fill in a form. But every tool we tried either asked us to
              install something, pay upfront, or upload the file and wait. So
              we built the editor we actually wanted to use.
            </p>
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              What Docket actually is
            </h2>
            <p>
              Docket is a PDF editor that runs entirely in your browser tab.
              Open a file, make your changes, and download it. There's no
              installation, no server processing your document, and nothing
              to configure first.
            </p>
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              Who it's for
            </h2>
            <p>
              Anyone who works with PDFs: students filling out applications,
              freelancers signing contracts, small business owners sending
              invoices, teachers building handouts. You don't need to be
              technical. If you can open a website, you can use Docket.
            </p>
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              What you can do with it
            </h2>
            <ul className="mt-1 list-disc space-y-2 pl-6">
              <li>Edit real text in a PDF without converting it to Word.</li>
              <li>Draw, type, or upload a signature and place it exactly.</li>
              <li>Merge PDFs together or split one into separate files.</li>
              <li>Annotate, highlight, and comment on a document.</li>
              <li>Fill out and build simple forms directly in the browser.</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              Is your file safe?
            </h2>
            <p>
              Your file never leaves your device. Docket reads and edits your
              PDF locally, in your browser's own memory, so there's no upload
              step for us to secure or a server copy for us to lose. See the{" "}
              <a href="/privacy" className="text-accent hover:underline">
                Privacy Policy
              </a>{" "}
              for the full picture.
            </p>
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              No limits, no tiers
            </h2>
            <p>
              Docket doesn't have a paid plan. There's no usage cap, no
              feature locked behind an upgrade, and no watermark added to your
              export. The free version isn't a trial or a stripped-down
              tier, it's the only version.
            </p>
          </section>

          <section>
            <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
              Who's behind it
            </h2>
            <p>
              Docket is built and maintained by a small team who wanted to
              solve a genuinely annoying problem. It keeps improving based on
              what people actually run into while editing real documents.
            </p>
          </section>
        </div>

        <div className="mt-16 rounded-panel border border-border bg-surface-2 p-8">
          <h2 className="mb-3 font-display text-2xl font-semibold tracking-[-0.01em] text-text">
            Our goal is simple
          </h2>
          <p className="text-lg leading-[1.75] text-muted">
            Editing a PDF should take two minutes, not twenty. No learning
            curve, no software to figure out, no plan to pick. Just open,
            edit, done.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
