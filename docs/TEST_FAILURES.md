# Test Failures & Known Issues

Updated after Phase 3 (`npm test`: **40 passed, 0 failed** in `lib/verification/__tests__/verification.test.ts`).

## 40-Case Verification Suite Failures

| Test ID | Input | Expected | Actual | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| — | — | — | No failing test cases in the current 40-case suite (`V01`–`V10`, `Q01`–`Q10`, `N01`–`N08`, `C01`–`C06`, `F01`–`F06`). | Mrunmai | Passing |

## Real Issues Found During Inspection & Verification

These are real defects or gaps observed directly during Phases 0–4 (kept separate from the 40-case Vitest table above so nothing is fabricated):

| Test ID / Ref | Input / Location | Expected | Actual | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| `INS-01` | `lib/verify.ts` `clean()` (curly quotes) | `"Don't store"` matches `"Don’t store"` after curly-quote normalization. | Pre-Phase-1 `clean()` normalized only case and whitespace, so curly quotes failed to match. | Mrunmai | Fixed (Phase 1 — `lib/verification/normalize.ts`) |
| `INS-02` | `lib/verify.ts` `flagsFor()` (full sentence) | Quoting `"need login"` from `"We do not need login."` is flagged `negation`. | Pre-Phase-1 `flagsFor()` checked only the quote text, missing negations/conditions elsewhere in the source sentence. | Mrunmai | Fixed (Phase 1 — `lib/verification/reviewFlags.ts`) |
| `INS-03` | `lib/verify.ts` vague, negation & condition lists | Include `"some"`, `"etc."`, `"if possible"`, `"fast"`, `"except"`, `"only if"`, `"until"`, `"once"`, `"provided"`, `"subject to"`, and return match positions. | Pre-Phase-1 starter regexes omitted those terms and did not return match positions. | Mrunmai | Fixed (Phase 1 — `lib/verification/vagueTerms.ts`, `reviewFlags.ts`) |
| `INS-04` | `lib/verify.ts` `rulesOnlyBrief()` | Fallback brief flags vague terms, negations, and conditions with a blank checklist and zero Confirmed items. | Pre-Phase-1 `rulesOnlyBrief()` only scanned for vague terms. | Mrunmai | Fixed (Phase 2 — `lib/verification/fallback.ts`) |
| `INS-05` | `app/api/brief/route.ts` client init | Missing `GEMINI_API_KEY` or `GoogleGenAI` constructor error returns `rules_only` fallback. | Pre-Phase-2 `new GoogleGenAI(...)` ran outside `try/catch` with no empty-key check. | Harshal | Fixed (Phase 2 — `app/api/brief/route.ts`) |
| `INS-06` | `components/brief/brief-workspace.tsx` fallback label | UI visibly labels `brief.mode === "rules_only"` as fallback. | Pre-Phase-2 fallback mode only appeared inside copied Markdown, not on screen. | Soham | Fixed (Phase 2 — `components/brief/brief-workspace.tsx`) |
| `INS-07` | `README.md` default extractor mode | Docs match `components/brief/extract.ts`. | README stated `EXTRACTOR_MODE = "mock"`, while code uses `EXTRACTOR_MODE = "api"`. | Soham / Mrunmai | Fixed (Phase 5 — `README.md`) |
| `DEP-01` | `npm install -D vitest` (`vitest@5.1.2`) | Resolves cleanly with existing `package.json`. | `vitest@5.1.2` conflicted with `@types/node@^20` (`ERESOLVE`). | Mrunmai | Fixed (Phase 3 — pinned `vitest@^4.1.12`) |
| `OPEN-01` | `components/brief/utils.ts` (`VAGUE_RE`) | Single shared vague-term list across verification and source-pane highlighting. | `utils.ts` keeps a separate `VAGUE_RE` (includes `flexible`, misses `etc.` and `if possible`), and `mock-extract.ts` resets `VAGUE_RE.lastIndex`. | Soham / Mrunmai | Open |
| `OPEN-02` | `components/brief/extract.ts` & `draft-store.ts` | Runtime Zod validation (`Brief.safeParse`) on API responses and loaded drafts. | `extract.ts` casts `data as Brief`, and `draft-store.ts` only checks `parsed.brief?.items`. | Soham | Open |
| `OPEN-03` | `lib/replies.ts` `applyReply()` | Confident client replies preserve or recompute review flags. | `applyReply()` sets `flags: []` unconditionally when a reply is not unsure. | Mrunmai | Open |
| `OPEN-04` | `components/brief/brief-workspace.tsx` (`SiteHeader`) | Copy buttons disabled until a `brief` exists. | `disabled={!hasDraft}` enables Copy buttons when `request` has text even before extraction (`brief === null`). | Soham | Open |
| `WARN-01` | `vitest.config.ts` | No Vite config loader warning during `npm test`. | Non-blocking Vite warning about ESM syntax in CommonJS package (suggests `.mts`/`.mjs`). | Mrunmai | Open (non-blocking) |
