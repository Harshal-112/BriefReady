import type { Brief, Item, LlmOutput } from "../schema";
import { checkItemQuote, quoteExists } from "./quoteCheck";
import { flagsForQuoteInRequest } from "./reviewFlags";
import type { DowngradeRecord, VerificationResult } from "./types";

const createEmptyBrief = (request: string, mode: Brief["mode"]): Brief => ({
  version: 1,
  request,
  mode,
  items: [],
  questions: [],
  conflicts: [],
  replies: [],
  checklist: [],
});

/**
 * Turns Zod-validated untrusted model output into a checked Brief plus
 * structured downgrade records (without mutating lib/schema.ts types).
 */
export function verifyBrief(request: string, out: LlmOutput): VerificationResult {
  const brief = createEmptyBrief(request, "ai");
  const ids = new Map<string, string>();
  const downgrades: DowngradeRecord[] = [];
  const downgradeReasons: Record<string, string> = {};

  brief.items = out.items.map((raw, n): Item => {
    const id = `i${n + 1}`;
    ids.set(raw.key, id);

    const check = checkItemQuote(request, raw.status, raw.quote);
    if (check.downgraded && check.reason) {
      downgrades.push({
        itemId: id,
        previousStatus: "confirmed",
        newStatus: "unclear",
        originalQuote: raw.quote,
        reason: check.reason,
      });
      downgradeReasons[id] = check.reason;
    }

    const { flags } = flagsForQuoteInRequest(request, check.quote);
    return {
      id,
      category: raw.category,
      status: check.status,
      text: raw.text,
      quote: check.quote,
      source: "request",
      flags,
    };
  });

  for (const q of out.questions) {
    const itemId = ids.get(q.itemKey);
    if (itemId) {
      brief.questions.push({
        id: `q${brief.questions.length + 1}`,
        itemId,
        text: q.text,
        priority: q.priority,
      });
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  brief.questions.sort((a, b) => rank[a.priority] - rank[b.priority]);

  for (const c of out.conflicts) {
    const itemId = ids.get(c.itemKey);
    if (itemId && quoteExists(request, c.firstQuote) && quoteExists(request, c.secondQuote)) {
      brief.conflicts.push({
        id: `c${brief.conflicts.length + 1}`,
        itemId,
        firstQuote: c.firstQuote,
        secondQuote: c.secondQuote,
        resolution: null,
      });
    }
  }

  brief.checklist = brief.items
    .filter((i) => i.status === "confirmed")
    .map((i) => ({ itemId: i.id, done: false }));

  return { brief, downgrades, downgradeReasons };
}
