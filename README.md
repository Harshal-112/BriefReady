# BriefReady — Request Brief Extractor

Turn a raw client request into a reviewed brief: exact source quotes, Confirmed / Unclear / Missing requirements, prioritised open questions, editable checklists, and conflicts only the user can resolve.

Built with Next.js 16.5 (App Router), React 19, TypeScript, Tailwind CSS 4 (Turbopack), shadcn-style UI primitives, Framer Motion, Lucide icons, Zod 4, Vitest 4, and Google Gemini via `@google/genai`.

## Problem

Client requests often mix concrete requirements with vague wording (`modern`, `ASAP`, `if possible`), hidden negations (`do not need login`), conditions (`only if legal approves`), contradictions, and missing decisions. BriefReady helps turn that raw text into a structured brief without inventing requirements—keeping confirmed items tied to exact source quotes and leaving unsettled fields marked **"To be confirmed"**.

## Features

- **Exact quote verification (`lib/verification/`):** A `Confirmed` item stays `Confirmed` only if its quote is non-empty and exists in the original request after normalizing only letter case, repeated whitespace, and curly quotes. Otherwise it is downgraded to `Unclear` with a recorded reason shown in the UI. Statuses are never upgraded automatically.
- **Vague-term detection:** Editable word/phrase list (`DEFAULT_VAGUE_TERMS`, including `modern`, `simple`, `ASAP`, `soon`, `user-friendly`, `fast`, `some`, `etc.`, `if possible`, and others). Case-insensitive, whole-word/phrase matching returning `[start, end)` positions.
- **Full-sentence review flags:** Checks negations (`no`, `not`, `never`, `without`, `except`, `don't`, `can't`, `won't`) and conditions (`if`, `unless`, `only if`, `until`, `once`, `provided`, `subject to`) against the **full source sentence(s)** containing every occurrence of a quote. Flags render as text badges (`Needs review: vague`, `Needs review: negation`, `Needs review: condition`), not only colour.
- **Safe `rules_only` fallback:** If `GEMINI_API_KEY` is missing, client init throws, or Gemini errors, times out, returns invalid JSON, or fails Zod validation, `POST /api/brief` returns a labelled `rules_only` fallback brief with rule-based flags, a blank checklist (`[]`), zero `Confirmed` items, and the user's original text intact. The UI displays a `Rules-only fallback` badge and status banner.
- **User-only conflict resolution:** Conflicting exact quotes are surfaced in `ConflictsPanel`; only the user picks a resolution.
- **Editable workspace & local persistence:** Inline editing (`Enter` saves / `Esc` cancels), status/priority selectors (blocking `Confirmed` without a quote), checklist progress, add/delete items and questions, Copy Brief (Markdown) / Copy Questions (text), 3 sample buttons, and `Ctrl/⌘ + Enter`. Drafts—including `item.flags` and `downgradeReasons`—auto-save to `localStorage` (`briefready:draft:v1`) and survive reloads.
- **Prompt-injection safety:** Pasted client text is treated as data (system instruction + plain React text rendering, never HTML).

## Architecture

```text
RequestInput (browser)
  └─ components/brief/extract.ts (EXTRACTOR_MODE = "api" | "mock")
       └─ POST /api/brief (app/api/brief/route.ts)
            1. In-memory rate limit (10 req / min / IP)
            2. Zod BriefRequest validation (10–5000 chars)
            3. Missing-key / init guard -> rulesOnlyBrief(request)
            4. Gemini multi-model loop with timeouts + LlmOutput Zod parse
            5. lib/verification/verifyBrief() -> quote check, downgrade reasons, full-sentence flags
            6. addRequired() -> ensures content & definition_of_done exist
            7. On any failure -> buildFallbackBrief(request) (mode: "rules_only")
       └─ localStorage draft store (brief + ui meta incl. downgradeReasons)
```

- `lib/schema.ts` is the shared Zod contract (API, UI, tests).
- `lib/verification/` holds pure, deterministic verification and fallback functions: `normalize.ts`, `vagueTerms.ts`, `quoteCheck.ts`, `reviewFlags.ts`, `verifyBrief.ts`, `fallback.ts`.
- `lib/verify.ts` re-exports/delegates to `lib/verification/` for backwards compatibility.
- Ownership (`AGENTS.md`): Harshal = `app/api/`; Soham = `app/` pages and `components/`; Mrunmai = `lib/` checks, tests, docs.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). By default, `components/brief/extract.ts` sets `EXTRACTOR_MODE = "api"`, which calls `POST /api/brief`.

To use Gemini:
```bash
cp .env.example .env.local   # then set GEMINI_API_KEY
```
Without `GEMINI_API_KEY`, `POST /api/brief` immediately returns `rules_only` fallback mode (rule-based flags plus blank checklist and "To be confirmed" items). To use the curated frontend-only demo samples instead of calling the API, set `EXTRACTOR_MODE = "mock"` in `components/brief/extract.ts`.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI mode | Google Gemini API key used by `POST /api/brief`. If unset, the route returns `rules_only` fallback. |
| `GEMINI_MODEL` | Optional | Overrides the first Gemini model tried by `POST /api/brief` (defaults to `gemini-3.5-flash-lite`). |

Put secrets in `.env.local` locally (gitignored) or in your hosting provider's environment settings. Never commit API keys.

## Tests & CI

```bash
npm test
```

- Uses **Vitest 4** (`vitest.config.ts`) in a Node environment with zero network calls (`@google/genai` is mocked).
- 40 deterministic table-driven test cases in [lib/verification/__tests__/verification.test.ts](lib/verification/__tests__/verification.test.ts): 10 vague terms, 10 quote checks, 8 negations, 6 conditions, and 6 fallback/edge cases (empty, 5000-char, Gemini error, invalid JSON, Zod validation failure, prompt injection).
- 5 realistic sample client requests in [lib/verification/__tests__/samples.ts](lib/verification/__tests__/samples.ts).
- GitHub Actions workflow [.github/workflows/test.yml](.github/workflows/test.yml) runs `npm ci` and `npm test` on every push and pull request.
- See [docs/TEST_FAILURES.md](docs/TEST_FAILURES.md) for current test status and known open issues, and [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) for a 3-minute demo walkthrough.

## Deployment (Vercel)

1. Import the repository into Vercel (framework preset: **Next.js**).
2. Build command: `npm run build` (default).
3. Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in **Project Settings → Environment Variables**.
4. Deploy. Without `GEMINI_API_KEY`, `POST /api/brief` stays available in `rules_only` fallback mode.

## Privacy note

Submitting a request in AI mode sends the pasted text to **Google's Gemini API** for processing. On the **free tier**, Google may use submitted text to improve its services. Avoid pasting confidential, regulated, or personal data. This notice is also shown permanently in the app via `PrivacyBanner`.

## Limitations

- **A matching quote shows the words exist in the original request, not that the interpretation is correct.** Human review is still required.
- Rule-based vague, negation, and condition checks rely on editable keyword/phrase lists; they cannot catch every implied ambiguity, double negative, or indirect condition.
- Rate limiting in `POST /api/brief` (10 requests/minute/IP) is held in memory per server instance and resets on restart or across serverless instances.
- Drafts are stored only in the browser's `localStorage` (`briefready:draft:v1`)—there is no backend database, authentication, or multi-device sync.
- `components/brief/utils.ts` still maintains a separate `VAGUE_RE` for source-pane highlighting (tracked in `docs/TEST_FAILURES.md`).
- `lib/replies.ts` currently clears `flags: []` on confident client replies (tracked in `docs/TEST_FAILURES.md`).
- `components/brief/extract.ts` casts the API JSON response to `Brief` rather than running `Brief.safeParse` (tracked in `docs/TEST_FAILURES.md`).

## Project setup from scratch (shadcn + Tailwind + TypeScript)

This repo already has all three configured. To recreate that setup in a fresh Next.js app:

```bash
npx create-next-app@latest briefready --typescript --tailwind --eslint --app
cd briefready
npx shadcn@latest init          # creates components.json, lib/utils.ts, CSS tokens
npx shadcn@latest add button badge card textarea input checkbox
npm install framer-motion lucide-react
```

`components.json` maps `@/components/ui` to `components/ui`, and `tsconfig.json` maps `@/*` to `./*`. Styles live in `app/globals.css` with Tailwind 4 `@theme inline` tokens.

**Keep UI components in `components/ui`:** the vendored `ClosingTiles` demo imports `@/components/ui/closing-tiles-sphere`, and shadcn CLI generates primitives into the `ui` alias by default. Putting components anywhere else breaks those imports and makes `npx shadcn add` write files to a different folder than your app imports. If you use a different folder, update both `aliases.ui` in `components.json` and `paths["@/*"]` in `tsconfig.json`.

## Closing Tiles Sphere component

- `components/ui/closing-tiles-sphere.tsx` — verbatim vendored component from [21st.dev / @floodesign](https://21st.dev/@floodesign/components/closing-tiles-sphere) (MIT notice preserved). Pure React + CSS 3D + WebGL; no extra component library required.
- `components/ui/demo.tsx` — standalone demo using the default settings.
- `components/ui/closing-tiles-unsplash.ts` — curated Unsplash stock images passed via the `tiles` prop in the app.

The component is used at the bottom of `app/page.tsx` via `BriefWorkspace`, with its CTA scrolling back to the request box. ESLint disables `@next/next/no-img-element` only for this file because the 3D sphere needs plain `<img>` elements with arbitrary remote tile URLs.

## Frontend structure

| File | Responsibility |
| --- | --- |
| `components/brief/brief-workspace.tsx` | Orchestrator: header, input, split-pane/mobile tabs, filters, progress bar, add/delete/edit state, `<MotionConfig reducedMotion="user">` |
| `components/brief/request-input.tsx` | Auto-growing textarea, 3 sample buttons, `Cmd/Ctrl + Enter`, Extract CTA with spinner, dismissible error + Retry |
| `components/brief/privacy-banner.tsx` | Always-visible Google API / free-tier privacy notice |
| `components/brief/original-request-pane.tsx` | Original text with clickable, pulsing source quotes and vague-word marks |
| `components/brief/extracted-item-card.tsx` | Requirement/question card with status & priority badges, inline edit, animated checkbox, strike-through, delete, linked highlight |
| `components/brief/conflicts-panel.tsx` | User-only conflict resolution with both exact quotes |
| `components/brief/copy-actions.tsx` | Copy Brief / Copy Questions with icon morph |
| `components/brief/skeleton-loader.tsx` | Animated shimmer loading state |
| `components/brief/toast.tsx` | Slide-in toast for copy and save actions |
| `components/brief/use-draft-storage.ts` | Custom hook for `localStorage` draft persistence and auto-save status |
| `components/brief/draft-store.ts` | External store backing `useSyncExternalStore` |
| `components/brief/mock-extract.ts` | Curated + rules-based mock extraction with delay and linked quote indices |
| `components/brief/extract.ts` | Single `EXTRACTOR_MODE` switch between mock and `POST /api/brief`; extracts optional `verification.downgradeReasons` |
| `components/brief/utils.ts` | Highlight span computation, status/priority labels, Markdown/text formatters |
| `components/brief/types.ts` | UI-only metadata types (priority/done for requirements, question completion) |

## Feature notes

- **Highlights:** `computeHighlights` maps exact `quote` strings to item IDs and marks vague terms (`modern`, `simple`, `ASAP`, `flexible`, `some`, etc.) in `brief.request`. Pasted text is always rendered as text, never HTML.
- **Team rules:** `lib/schema.ts` is untouched. Confirmed items require an exact quote (attempting to set Confirmed without one keeps status `Unclear` and shows a toast); unsettled fields read "To be confirmed"; only the user resolves conflicts.
- **Draft persistence:** `localStorage` key `briefready:draft:v1` stores raw input, brief (including `mode` and `item.flags`), edits, status/priority changes, checkbox states, and `downgradeReasons`, restored on reload with "Reset / New Draft".
- **Accessibility:** visible focus rings, `Cmd/Ctrl + Enter`, `Enter` to save / `Escape` to cancel inline edits, status labels as text plus color, ≥44px mobile touch targets on primary controls, and `MotionConfig reducedMotion="user"`.
- **Motion:** damped springs (`stiffness: 350, damping: 30`), `layout` split-pane transition, staggered card reveals (`0.04s`), `layoutId` sliding pills for mobile tabs and status filters, animated checkmark draw, and highlight pulse.

## Team conventions

See `AGENTS.md`. Never commit API keys (`.env.local` is gitignored), work on your own branch, and merge through a pull request.
