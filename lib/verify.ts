// lib/verify.ts: turns untrusted model output into a checked Brief
// Delegates quote checking, review flags, and verification to lib/verification/.
import type { Brief, Category, Flag, Item, LlmOutput } from "./schema";
import { quoteExists, verifyBrief } from "./verification";

export { quoteExists, verifyBrief };

const VAGUE = /\b(modern|simple|asap|quickly|soon|nice|clean|professional|user[- ]friendly)\b/gi;
const NEGATION = /\b(no|not|never|without)\b|n't\b/i;
const CONDITION = /\b(if|unless|only when|depending)\b/i;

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
  return verifyBrief(request, out).brief;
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
