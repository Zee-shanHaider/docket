# UI Redesign Plan — Docket

**Status legend:** `[ ]` not started · `[~]` in progress · `[x]` done

This tracks a full visual redesign pass across the whole app (marketing pages + the
working editor shell). It is a **UI/theme-only** pass — see "Non-goals" below.
Update this file's checkboxes as work lands; don't let it drift from reality.

---

## 1. Decisions locked in (do not re-litigate without the user)

- **Scope:** whole app — Landing, About, Terms, Privacy, and the editor shell
  (toolbar, sidebar, panels, modals). See `PRODUCT.md`.
- **Brand name:** "Docket" — replaces both legacy names in the codebase
  (`PDFPro` in `index.html`/`CLAUDE.md`, `PDF UPDATER` everywhere else).
- **Audience/register:** everyday & freelance users — approachable, not corporate.
- **Visual direction:** the user picked the **standing exit** over a generated
  "Desk & Paper-Trail" concept — i.e. a refined, conventional modern-SaaS
  structure, executed at high craft, not an invented metaphor.
- **Craft bar: Linear.** Restrained neutral-plus-one-accent color, precise/tight
  type hierarchy, minimal purposeful motion, crisp low-opacity shadows (not
  glow/blur), high density without clutter. This sets *execution quality*, not
  Linear's dark-only developer tone — Docket keeps its warmth (copy, icons,
  coral accent) for its non-technical audience.
- **Both light and dark themes are required**, fully realized (not one
  "real" theme with the other as an afterthought). Default should follow
  system preference on first visit, then persist the user's explicit choice.

### Non-goals (do not touch in this pass)

- No changes to `src/lib/`, `src/store/pdfEditorStore.ts` business logic, the
  Fabric/pdf.js/pdf-lib integration, coordinate math, export pipeline, or
  history/undo invariants — see `CLAUDE.md`. Class names / inline style props
  on existing elements may change; behavior may not.
- No marketing copy rewrites. Where the brand-name token appears literally
  (title tags, footer, nav, Logo, schema `name`), swap the token only — do not
  rewrite surrounding sentences. Bulk paragraph copy (About/Terms/Privacy body,
  testimonials, stats) stays as-is until the user's separate content phase.
- No new dependencies unless truly necessary (lucide-react is already present
  and covers the icon needs below).

---

## 2. Craft-floor rules being enforced (mechanical, non-negotiable)

Found in the current implementation and must be corrected everywhere, not just
on pages we're otherwise touching lightly:

- **Remove all gradient text** (`.accent-gradient`, `.gradient-text`,
  `.pricing-tag-gradient`). Emphasis comes from weight/size/solid accent color.
- **Remove every emoji used as an icon** (✏️ 🖊️ 🖋️ 📐 🗜️ 🔗 ✂️ 🔄 🔒 ⚡ 📄 ⬆ ✓ ★
  etc. across Landing/EditorShell/etc.) — replace with `lucide-react` icons,
  one consistent stroke width, used the same way icons already are in
  `EditorShell.tsx`.
- **Remove every "kicker"/eyebrow label above a heading** ("Everything you
  need", "How it works", "Loved by users", "Pricing" tracked-uppercase labels).
  This is a hard ban — delete, let the heading carry its own weight.
- **Remove the decorative hero grid + blurred glow blob + noise overlay**
  (`.hero-grid-bg`, `.hero-glow`, `.noise-overlay`) — these are the exact
  "near-black + neon glow" AI-interface cliché this redesign exists to move
  away from. Replace with a precise, restrained composition.
- **Section step numbers in "How it works" (01/02/03) stay** — the sequence is
  real (three ordered steps), so numbering carries information; this is the
  named exception, not a violation.
- Card radii to the 12–16px band (current `--radius-panel: 20px` used for
  cards is slightly over-round); reserve full pills for small controls/badges
  only, which is already how `--radius-pill` is used.
- Theme every browser-default surface from the palette: selection color, caret,
  custom scrollbar (already partially done in `.editor-theme`), focus rings.
- Contrast ≥4.5:1 body text / ≥3:1 large text in **both** themes — verify with
  the refined palette, not just inherited from the old tokens.

---

## 3. Design tokens (`src/index.css`)

Current tokens are confusingly named (`--color-near-black` is *white* by
default, actual near-black only under `.dark` — a legacy leftover from when
the site was dark-only). Renaming to semantic tokens:

| Old token | New token | Notes |
|---|---|---|
| `--color-near-black` | `--color-bg` | page background |
| `--color-off-black` | `--color-bg-elevated` | secondary page bg (used by editor) |
| `--color-surface` | `--color-surface` | cards, panels |
| `--color-surface-alt` | `--color-surface-hover` / `--color-surface-2` | |
| `--color-surface-3` | `--color-surface-3` | kept |
| `--color-text` / `--color-muted` / `--color-placeholder` | kept, same names | already sensible |
| `--color-border` / `--color-ring` / `--color-input-border` | kept | already sensible |
| `--color-primary` / `-hover` / `-pressed` | kept | refine exact hue for contrast in both themes |
| `--color-accent` / `-hover` | **retire** — one accent only (Restrained strategy), fold into `--color-primary` |
| `--color-gold` | kept, semantic "warning/highlight" only, not decorative |
| `--color-green` | kept, semantic "success" only |
| pastel set (`coral`, `coral-dark`, `rose-pastel`, `teal-pastel`, `teal-dark`, `orange-pastel`, `pink-pastel`) | **remove** — confirmed unused outside `LandingPage.tsx` decorative treatments being deleted anyway |

Other token changes:

- **Typography:** `--font-display` / `--font-body` move from Atkinson
  Hyperlegible to **Inter** (already loaded via Google Fonts link, matches the
  Linear craft-bar reference, justified by the explicit pin — not a lazy
  default). Trim `index.html`'s font `<link>` to Inter only; the other seven
  families (Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display,
  Lora, Merriweather) and Atkinson Hyperlegible are confirmed dead weight —
  the editor's native-text tool only ever offers the four base-14 PDF fonts
  (Helvetica/Times/Georgia/Courier, see `TextEditToolbar.tsx`), never these.
- **Shadows:** replace the heavy-blur/glow shadow tokens with tighter,
  lower-opacity elevation shadows (offset + soft blur, no colored halo).
- **Motion:** keep `fade-in-up`, `slide-up`, marquee/logo-scroll (functional
  content carousels). Drop `pulse-glow`, `float`/`float-delayed*`, `blink` —
  replace the hero's floating-badges treatment with something restrained.
- **Theme application:** fix `pdfEditorStore.ts` `theme` handling to (1) read
  `prefers-color-scheme` for the initial value instead of hardcoding
  `"light"`, (2) persist the user's explicit toggle choice to `localStorage`
  and read it back on load, before falling back to system preference.

---

## 4. File-by-file checklist

### Foundation
- [ ] `src/index.css` — token rename + retire pastel/gradient/glow tokens, new shadow/motion tokens
- [ ] `index.html` — title/meta → "Docket", trim font `<link>` to Inter only
- [ ] `src/store/pdfEditorStore.ts` — theme: system-preference default + localStorage persistence
- [ ] `src/components/Logo.tsx` — new mark/wordmark for "Docket" (keep `iconOnly`/`height` API so call sites don't change)
- [ ] `src/components/ui/Button.tsx` — audit against new tokens/radii

### Marketing shell
- [ ] `src/components/Navbar.tsx`
- [ ] `src/components/Footer.tsx`

### Landing page (`src/pages/LandingPage.tsx`)
- [ ] Hero — remove grid/glow/noise decoration, gradient text, emoji; rebuild composition
- [ ] Logos strip — keep structure, restyle
- [ ] Marquee strip — keep structure, restyle
- [ ] Features section — remove eyebrow, replace emoji icons with lucide, re-balance bento sizing
- [ ] Stats row — remove gradient text
- [ ] How it works — remove eyebrow (keep numbered steps), restyle preview panel, remove emoji
- [ ] Testimonials — remove eyebrow, restyle
- [ ] Pricing — remove eyebrow, gradient text
- [ ] CTA — remove glow decoration, emoji

### Other marketing pages
- [ ] `src/pages/AboutPage.tsx`
- [ ] `src/pages/TermsPage.tsx`
- [ ] `src/pages/PrivacyPage.tsx`
- [ ] `src/components/SEO.tsx` — default site name → "Docket"

### Editor shell & panels
- [ ] `src/components/EditorShell.tsx` — toolbar/sidebar/top bar/bottom bar restyle to new tokens, remove emoji (📄⬆)
- [ ] `src/components/DocumentReadyScreen.tsx`
- [ ] `src/components/ExportingOverlay.tsx`
- [ ] `src/components/ToastHost.tsx`
- [ ] `src/components/ThumbnailSidebar.tsx`
- [ ] `src/components/CreateSignatureModal.tsx`
- [ ] `src/components/SignatureDrawPad.tsx`
- [ ] `src/components/CreateStampModal.tsx`
- [ ] `src/components/FindReplaceModal.tsx`
- [ ] `src/components/UndoHistoryDialog.tsx`
- [ ] `src/components/ShareDocumentModal.tsx`
- [ ] `src/components/CommentPanel.tsx` / `CommentPopover.tsx`
- [ ] `src/components/FormFieldFloatingToolbar.tsx`
- [ ] `src/components/ImagePropertiesPanel.tsx`
- [ ] `src/components/LinkPropertiesPopover.tsx`
- [ ] `src/components/ShapePropertiesToolbar.tsx`
- [ ] `src/components/TextEditToolbar.tsx`

Note: `PDFPage.tsx` / `PDFViewer.tsx` render the actual PDF canvas stack — these
should need little to no visual change (the canvas itself isn't "UI chrome"),
but their surrounding chrome (page borders, loading states) should pick up the
new tokens.

---

## 5. Verification (before calling any phase done)

- [ ] `pnpm build` (tsc + vite build) passes
- [ ] `pnpm lint` passes
- [ ] Dev server: visually check Landing, About, Terms, Privacy, Editor (with a
      doc loaded) in **both** light and dark, desktop + mobile widths
- [ ] Grep for stale old token class names (`bg-near-black`, `text-off-black`,
      `accent-gradient`, `gradient-text`, emoji glyphs) to confirm nothing was
      missed
- [ ] Confirm existing functionality untouched: tool switching, undo/redo,
      export, page insert/delete/rotate still work in the running editor

---

## 6. Progress log

- 2026-08-14 — Plan created. PRODUCT.md written, direction confirmed (canon,
  craft bar = Linear), brand name confirmed ("Docket"). Starting Phase 1
  (foundation tokens).
