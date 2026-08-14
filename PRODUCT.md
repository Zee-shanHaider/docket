# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyday and freelance users doing quick, one-off PDF edits: students, freelancers, individuals handling a form, contract, or document. They value speed and zero friction — no signup, no install, no watermark — over deep power-user features. Confirmed by the user (redesign should target this audience's visual expectations, not a corporate/enterprise tone).

## Product Purpose

Docket is a fully client-side, browser-based PDF editor (no backend). It loads a PDF, lets the user edit native text, annotate, draw, add images/signatures/stamps/form-fields/links/comments, and exports a real edited PDF — entirely in the browser. Success = a user can open a PDF and ship an edited version in minutes without creating an account or leaving the tab.

## Positioning

True client-side editing: pdf.js renders/reads, Fabric.js is the interactive overlay, pdf-lib writes the export — nothing is uploaded to a server to be edited. That is a mechanism most competitors (and this product's own current marketing copy — see Evidence on Hand) cannot truthfully claim if they process files server-side.

## Operating Context

- Routes: `/` (landing), `/editor`, `/about`, `/terms`, `/privacy`.
- Redesign scope (confirmed by user): the **whole app** — marketing pages (Landing/About/Terms/Privacy) *and* the working editor shell (toolbar, sidebar, panels, modals, canvas chrome).
- This pass is UI/visual only. Content/copy rewriting (non-AI-sounding, engaging marketing text) is a deliberately separate, later phase the user will drive.

## Capabilities and Constraints

- No backend — all processing is client-side (pdf.js / Fabric.js / pdf-lib). See `CLAUDE.md` for the full architecture (per-page layered rendering, coordinate systems, export pipeline, history/undo-redo invariants).
- Package manager `pnpm`; no test framework configured.
- Hard constraint for this redesign: preserve all existing functionality exactly (tools, undo/redo, export pipeline, coordinate math, HiDPI handling). This is a pure visual/theme pass, not a refactor — do not touch business logic in `src/lib/`, `src/store/`, or the Fabric/pdf.js/pdf-lib integration code beyond class names / inline styles needed for the new look.
- A theme toggle already exists (Zustand `theme` field in `pdfEditorStore.ts`, applies/removes a `.dark` class on `document.documentElement`; tokens defined in `src/index.css`). Gaps to fix as part of this redesign: no persistence across reloads (resets to `"light"` every load) and no system-preference (`prefers-color-scheme`) detection on first visit.

## Brand Commitments

- **New brand name: "Docket"** — replaces two inconsistent legacy names found in the codebase (`"PDFPro"` in `index.html` meta/title and `CLAUDE.md`; `"PDF UPDATER"` in the Logo SVG, Footer, About/Terms/Privacy copy, and page schema). User has not verified domain/trademark availability — that's on them before any public launch.
- The current `Logo.tsx` hardcodes "PDF" + "UPDATER" as SVG text inside a 3D-perspective page-frame icon. It needs a new mark/wordmark for "Docket" as part of this redesign (this is a visual/brand-chrome change, not a content rewrite).
- Renaming is mechanical where the old names appear as a literal brand token (title tags, footer copyright, nav, schema `name` field, Logo) — swap the token, don't rewrite surrounding sentences/tone. Bulk paragraph copy (About/Terms/Privacy body text) otherwise stays as-is until the user's later content phase.

### Visual direction (confirmed)

A concrete "Desk & Paper-Trail" concept (stamps, folders, tabbed dividers) was generated and offered against the category-standard alternative. **User chose the standing exit: a refined, high-craft conventional modern-SaaS look, not an invented metaphor.** Per the user's explicit pick, execute this at full fidelity rather than a half-committed version of it.

- **Craft bar: Linear** (user-selected, single reference). Read as: restrained neutral-plus-one-accent color use, precise/tight type hierarchy, minimal but purposeful motion, crisp low-opacity shadows over glow/blur effects, high density without clutter.
- This is a bar for *execution quality and restraint*, not an instruction to copy Linear's dark-only, developer-tool tone — Docket's audience is everyday/freelance users (confirmed earlier), so warmth in copy/icons/accent color stays, the precision and restraint come from Linear.
- Explicitly avoid the two AI-generated-interface tells the current landing page already exhibits: (1) heavy blurred color-glow blobs behind a near-black hero, (2) decorative noise overlays and floating badge clutter. Replace with precise, intentional composition.

## Evidence on Hand

- No real testimonials, customer logos, usage stats, or press exist. The current landing page's testimonials (Sarah R., Marcus K., Jamie P.), the "Trusted by teams at Notion/Figma/Stripe/..." logo strip, and animated stats ("2M+ PDFs processed", "180+ countries", "0.3s load time") are placeholder content, not real evidence. Preserve them as-is visually in this pass (structure/placement can be kept), but do not treat them as real claims to build on, and flag for the user's later content pass.
- **Copy/architecture conflict to flag, not fix now**: existing landing/pricing copy claims files are processed on a server and "deleted after 1h", and mentions a paid "Pro API for developers" — this contradicts the actual fully-client-side, no-backend architecture in `CLAUDE.md`. Leave as-is for this UI pass; surface it when the user does the content rewrite.

## Product Principles

1. Never let the UI (or future copy) imply server-side file handling — the real mechanism is 100% client-side, and that's the product's actual privacy/speed edge.
2. Zero friction stays visible in the design: no-signup, no-watermark, free-forever cues should read clearly in the new visual language, not just in text.
3. One product, not two skins: the marketing site and the working editor should feel like the same coherent brand after this pass, not a flashy landing page bolted onto a plain app.
4. Form changes, function doesn't: every visual change in this pass must leave existing tool behavior, export correctness, and coordinate-math invariants untouched.

## Accessibility & Inclusion

No explicit standard was required by the user. Given the "modern, professional" bar requested, default to WCAG AA contrast in both light and dark themes as a baseline rather than a confirmed hard requirement.
