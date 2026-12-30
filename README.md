# BriefReady — Request Brief Extractor

Turn a raw client request into a reviewed brief: exact source quotes, Confirmed / Unclear / Missing requirements, prioritised open questions, editable checklists, and conflicts only the user can resolve.

Built with Next.js 16.5 (App Router), React 19, TypeScript, Tailwind CSS 4 (Turbopack), shadcn-style UI primitives, Framer Motion, Lucide icons, Zod 4, and Google Gemini via `@google/genai`.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The UI works immediately in **demo extraction mode** (`components/brief/extract.ts` → `EXTRACTOR_MODE = "mock"`), with a realistic delay and curated samples so all highlights, filters, and editing flows work without an API key.

To use the real Gemini-backed endpoint:
```bash
cp .env.example .env.local   # then add your GEMINI_API_KEY
```
and set `EXTRACTOR_MODE = "api"` in `components/brief/extract.ts`. Without `GEMINI_API_KEY`, `POST /api/brief` falls back to `rules_only` mode (vague-word flags plus "To be confirmed" items).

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
| `components/brief/extract.ts` | Single `EXTRACTOR_MODE` switch between mock and `POST /api/brief` |
| `components/brief/utils.ts` | Highlight span computation, status/priority labels, Markdown/text formatters |
| `components/brief/types.ts` | UI-only metadata types (priority/done for requirements, question completion) |

## Feature notes

- **Highlights:** `computeHighlights` maps exact `quote` strings to item IDs and marks vague terms (`modern`, `simple`, `ASAP`, `flexible`, `some`, etc.) in `brief.request`. Pasted text is always rendered as text, never HTML.
- **Team rules:** `lib/schema.ts` is untouched. Confirmed items require an exact quote (attempting to set Confirmed without one keeps status `Unclear` and shows a toast); unsettled fields read "To be confirmed"; only the user resolves conflicts.
- **Draft persistence:** `localStorage` key `briefready:draft:v1` stores raw input, brief, edits, status/priority changes, and checkbox states, restored on reload with "Reset / New Draft".
- **Accessibility:** visible focus rings, `Cmd/Ctrl + Enter`, `Enter` to save / `Escape` to cancel inline edits, status labels as text plus color, ≥44px mobile touch targets on primary controls, and `MotionConfig reducedMotion="user"`.
- **Motion:** damped springs (`stiffness: 350, damping: 30`), `layout` split-pane transition, staggered card reveals (`0.04s`), `layoutId` sliding pills for mobile tabs and status filters, animated checkmark draw, and highlight pulse.

## Team conventions

See `AGENTS.md`. Never commit API keys (`.env.local` is gitignored), work on your own branch, and merge through a pull request.
