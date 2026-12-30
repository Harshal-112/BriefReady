import type { Brief, Category, Item, Question } from "../schema";
import {
  DEFAULT_CONDITION_TERMS,
  DEFAULT_NEGATION_TERMS,
  findConditionMatches,
  findNegationMatches,
  flagsForQuoteInRequest,
  getSentenceContaining,
} from "./reviewFlags";
import { DEFAULT_VAGUE_TERMS, findVagueTerms } from "./vagueTerms";

const BASELINE_MISSING: readonly {
  category: Category;
  text: string;
  question: string;
  priority: Question["priority"];
}[] = [
  {
    category: "deliverable",
    text: "Deliverables: To be confirmed",
    question: "What should be delivered?",
    priority: "high",
  },
  {
    category: "date",
    text: "Deadline: To be confirmed",
    question: "What date do you need it by?",
    priority: "high",
  },
  {
    category: "content",
    text: "Content owner: To be confirmed",
    question: "Who will provide the content?",
    priority: "medium",
  },
  {
    category: "definition_of_done",
    text: "Definition of done: To be confirmed",
    question: "How will we agree it is finished?",
    priority: "medium",
  },
];

type FallbackEntry = {
  start: number;
  end: number;
  category: Category;
  text: string;
  quote: string;
  question: string;
  priority: Question["priority"];
};

/**
 * Rule-based fallback used when Gemini errors, times out, returns invalid JSON,
 * fails Zod validation, or is not configured.
 *
 * Guarantees:
 * - mode is "rules_only" (clearly labelled as fallback)
 * - checklist is always blank ([])
 * - NO item is ever marked "confirmed"
 * - original request text is preserved verbatim
 */
export function buildFallbackBrief(
  request: string,
  options?: {
    vagueTerms?: readonly string[];
    negationTerms?: readonly string[];
    conditionTerms?: readonly string[];
  },
): Brief {
  const vagueTerms = options?.vagueTerms ?? DEFAULT_VAGUE_TERMS;
  const negationTerms = options?.negationTerms ?? DEFAULT_NEGATION_TERMS;
  const conditionTerms = options?.conditionTerms ?? DEFAULT_CONDITION_TERMS;

  const vagueMatches = findVagueTerms(request, vagueTerms);
  const negationMatches = findNegationMatches(request, negationTerms);
  const conditionMatches = findConditionMatches(request, conditionTerms);

  const entries: FallbackEntry[] = [];

  for (const m of vagueMatches) {
    entries.push({
      start: m.start,
      end: m.end,
      category: "other",
      text: `Vague term (fallback): "${m.match}" — to be confirmed`,
      quote: m.match,
      question: `What exactly do you mean by "${m.match}"?`,
      priority: "medium",
    });
  }

  const coveredByVague = (start: number, end: number) =>
    vagueMatches.some((v) => start >= v.start && end <= v.end);

  for (const m of negationMatches) {
    if (coveredByVague(m.start, m.end)) continue;
    const sentence = getSentenceContaining(request, m.start, m.end);
    entries.push({
      start: m.start,
      end: m.end,
      category: "constraint",
      text: `Negation detected (fallback): "${m.match}" — to be confirmed`,
      quote: m.match,
      question: `Please confirm the negation or exclusion in: "${sentence}"`,
      priority: "high",
    });
  }

  for (const m of conditionMatches) {
    if (coveredByVague(m.start, m.end)) continue;
    const sentence = getSentenceContaining(request, m.start, m.end);
    entries.push({
      start: m.start,
      end: m.end,
      category: "constraint",
      text: `Condition detected (fallback): "${m.match}" — to be confirmed`,
      quote: m.match,
      question: `Please confirm the condition in: "${sentence}"`,
      priority: "high",
    });
  }

  entries.sort((a, b) => a.start - b.start || b.end - a.end);

  const items: Item[] = [];
  const questions: Question[] = [];

  const add = (
    category: Category,
    status: "unclear" | "missing",
    text: string,
    quote: string | null,
    question: string,
    priority: Question["priority"],
  ) => {
    const id = `i${items.length + 1}`;
    const flags = quote
      ? flagsForQuoteInRequest(request, quote, { vagueTerms, negationTerms, conditionTerms }).flags
      : [];
    items.push({ id, category, status, text, quote, source: "request", flags });
    questions.push({ id: `q${questions.length + 1}`, itemId: id, text: question, priority });
  };

  for (const entry of entries) {
    add(entry.category, "unclear", entry.text, entry.quote, entry.question, entry.priority);
  }

  for (const base of BASELINE_MISSING) {
    add(base.category, "missing", base.text, null, base.question, base.priority);
  }

  const rank = { high: 0, medium: 1, low: 2 };
  questions.sort((a, b) => rank[a.priority] - rank[b.priority]);

  return {
    version: 1,
    request,
    mode: "rules_only",
    items,
    questions,
    conflicts: [],
    replies: [],
    checklist: [],
  };
}
