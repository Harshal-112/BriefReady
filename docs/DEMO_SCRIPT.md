# BriefReady — 3-Minute Demo Script

Uses sample request **`S4` (Negations and conditions)** from [lib/verification/__tests__/samples.ts](../lib/verification/__tests__/samples.ts):

> Build an internal portal. We do not need login for public views, and never store card details. Allow checkout without an account, except for bulk orders. We don’t support CSV import; admins can't delete audit logs and guests won't see pricing. Add SSO only if legal approves. Hide reports unless enabled. Keep drafts locked until review and send alerts once published. Launch Friday provided QA passes, subject to budget.

> **Before starting:** Run `npm run dev` and open [http://localhost:3000](http://localhost:3000).
> - With `GEMINI_API_KEY` in `.env.local`, the app runs in **AI mode** (`POST /api/brief` → Gemini → Zod → `lib/verification/`).
> - Without `GEMINI_API_KEY`, the app automatically enters **`rules_only` fallback mode**, which is also great to show in step 4.

---

## 0:00 – 0:25 · The Problem & Privacy Notice
- **Say:** "Clients send messy requests full of vague words, hidden negations, and conditions. BriefReady turns pasted text into an editable brief where confirmed items stay tied to exact source quotes—and unsettled decisions stay marked `To be confirmed`."
- **Show:** Point out the always-visible **Privacy notice** banner below the input box explaining that submitted text goes to Google's API and may be used to improve services on the free tier.

## 0:25 – 0:55 · Paste & Extract (`S4`)
- **Action:** Paste sample request `S4` into the textarea and press **`Ctrl/⌘ + Enter`** (or click **Extract Brief**).
- **Say:** "Pasted text is treated strictly as data, never rendered as HTML, and never allowed to override instructions. On the server, `POST /api/brief` validates input with Zod, calls Gemini, validates the JSON output against `LlmOutput`, and then runs pure deterministic checks in `lib/verification/`."
- **Show:** Brief comparison view appears with the unedited **Original request** pane beside the extracted requirements, open questions, and checklist.

## 0:55 – 1:45 · Quote Verification & Full-Sentence Review Flags
- **Show:**
  - Click or hover a requirement card to highlight its linked quote in the original request pane.
  - Point out the text badges: status (`Confirmed`, `Unclear`, `Missing`) and review flags (**`Needs review: negation`**, **`Needs review: condition`**, **`Needs review: vague`**)—never conveyed by colour alone.
  - Explain the key verification rule: "Negations and conditions are checked across the **full source sentence**, not just the quote. Even if a quote says `need login` from `We do not need login`, it still gets `Needs review: negation`."
  - Mention quote check: "If a `Confirmed` item has an empty or fabricated quote, it is automatically downgraded to `Unclear` with the reason displayed under the quote."
  - Note the core limitation: **"A matching quote proves those words exist in the request—not that the interpretation is right."**

## 1:45 – 2:15 · Editing, Checklist, Reload Persistence & Copy
- **Action:**
  - Try changing a `Missing` item's status to `Confirmed`—show the toast keeping it `Unclear` because it lacks an exact quote.
  - Edit one requirement inline (`Enter` saves, `Esc` cancels) and tick a checklist checkbox to show the progress bar updating.
  - Reload the page—show that the draft, edits, `flags`, and any `downgradeReasons` restore automatically from `localStorage` (`briefready:draft:v1`).
  - Click **Copy Brief** or **Copy Questions** to show Markdown/plain-text export.

## 2:15 – 2:45 · Safe Fallback Mode
- **Show:** (If `GEMINI_API_KEY` is unset, you are already looking at it; otherwise explain what happens on API error, timeout, invalid JSON, or Zod failure.)
- **Point out:**
  - The **`Rules-only fallback`** badge and status banner at the top of the extracted brief.
  - Rule-based flags for vague terms, negations, and conditions are still generated.
  - The checklist is blank, **nothing is marked `Confirmed`**, and the user's original request text is preserved.

## 2:45 – 3:00 · Deterministic Tests & CI
- **Say:** "All verification rules are backed by 40 deterministic table-driven Vitest tests covering vague terms, quote checks, negations, conditions, fallback, empty/5000-character inputs, Gemini errors, invalid JSON, Zod failures, and prompt injection. `@google/genai` is mocked, so tests never hit the network, and GitHub Actions runs `npm ci` and `npm test` on every push and pull request."
- **Wrap up:** "Thank you—happy to take questions."
