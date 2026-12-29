// lib/verify.ts: turns untrusted model output into a checked Brief
// Starter version. Mrunmai owns this file: extend the word lists and add tests.
import type { Brief, Category, Flag, Item, LlmOutput } from "./schema";

const VAGUE = /\b(modern|simple|asap|quickly|soon|nice|clean|professional|user[- ]friendly)\b/gi;
const NEGATION = /\b(no|not|never|without)\b|n't\b/i;
const CONDITION = /\b(if|unless|only when|depending)\b/i;

const clean = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
export const quoteExists = (request: string, quote: string) =>
  clean(quote).length > 0 && clean(request).includes(clean(quote));

function flagsFor(quote: string | null): Flag[] {
  if (!quote) return [];
  const flags: Flag[] = [];
  if (new RegExp(VAGUE.source, "i").test(quote)) flags.push("vague");
  if (NEGATION.test(quote)) flags.push("negation");
  if (CONDITION.test(quote)) flags.push("condition");
  return flags;
}

const empty = (request: string, mode: Brief["mode"]): Brief => ({
  version: 1, request, mode,
  items: [], questions: [], conflicts: [], replies: [], checklist: [],
});

export function buildBrief(request: string, out: LlmOutput): Brief {
  const brief = empty(request, "ai");
  const ids = new Map<string, string>();

  brief.items = out.items.map((raw, n): Item => {
    const id = `i${n + 1}`;
    ids.set(raw.key, id);
    const found = raw.quote !== null && quoteExists(request, raw.quote);
    const quote = found && raw.status !== "missing" ? raw.quote : null;
    const status = raw.status === "confirmed" && !found ? "unclear" : raw.status;
    return { id, category: raw.category, status, text: raw.text, quote,
      source: "request", flags: flagsFor(quote) };
  });

  for (const q of out.questions) {
    const itemId = ids.get(q.itemKey);
    if (itemId) brief.questions.push({
      id: `q${brief.questions.length + 1}`, itemId, text: q.text, priority: q.priority });
  }
  const rank = { high: 0, medium: 1, low: 2 };
  brief.questions.sort((a, b) => rank[a.priority] - rank[b.priority]);

  for (const c of out.conflicts) {
    const itemId = ids.get(c.itemKey);
    if (itemId && quoteExists(request, c.firstQuote) && quoteExists(request, c.secondQuote))
      brief.conflicts.push({ id: `c${brief.conflicts.length + 1}`, itemId,
        firstQuote: c.firstQuote, secondQuote: c.secondQuote, resolution: null });
  }

  brief.checklist = brief.items
    .filter((i) => i.status === "confirmed")
    .map((i) => ({ itemId: i.id, done: false }));
  return brief;
}

// Used when Gemini fails: vague-word flags plus a blank checklist of questions
export function rulesOnlyBrief(request: string): Brief {
  const brief = empty(request, "rules_only");
  const add = (category: Category, status: Item["status"], text: string,
    quote: string | null, question: string) => {
    const id = `i${brief.items.length + 1}`;
    brief.items.push({ id, category, status, text, quote, source: "request", flags: flagsFor(quote) });
    brief.questions.push({ id: `q${brief.questions.length + 1}`, itemId: id, text: question, priority: "medium" });
  };
  for (const m of request.matchAll(VAGUE))
    add("other", "unclear", `Vague term: ${m[0]}`, m[0], `What exactly do you mean by "${m[0]}"?`);
  add("deliverable", "missing", "Deliverables: to be confirmed", null, "What should be delivered?");
  add("date", "missing", "Deadline: to be confirmed", null, "What date do you need it by?");
  add("content", "missing", "Content owner: to be confirmed", null, "Who will provide the content?");
  add("definition_of_done", "missing", "Definition of done: to be confirmed", null, "How will we agree it is finished?");
  return brief;
}
