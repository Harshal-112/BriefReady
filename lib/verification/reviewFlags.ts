import type { Flag } from "../schema";
import { normalizeQuotes } from "./normalize";
import { findQuoteSpans } from "./quoteCheck";
import type { FlagSummary, ReviewMatch } from "./types";
import { buildPhraseRegExp, DEFAULT_VAGUE_TERMS, findVagueTerms } from "./vagueTerms";

/** Editable negation trigger words/phrases. */
export const DEFAULT_NEGATION_TERMS: readonly string[] = [
  "no",
  "not",
  "never",
  "without",
  "except",
  "don't",
  "can't",
  "won't",
];

/** Editable condition trigger words/phrases. */
export const DEFAULT_CONDITION_TERMS: readonly string[] = [
  "only if",
  "subject to",
  "if",
  "unless",
  "until",
  "once",
  "provided",
];

const FLAG_ORDER: readonly Flag[] = ["vague", "negation", "condition"];

function isSentenceBoundary(text: string, index: number): boolean {
  const ch = text[index];
  if (ch === "\n" || ch === "!" || ch === "?") return true;
  if (ch === ".") {
    const prev = text[index - 1] ?? "";
    const next = text[index + 1] ?? "";
    // Do not split decimal numbers or version numbers like "10.50" or "v1.2".
    if (/\d/.test(prev) && /\d/.test(next)) return false;
    // Do not split mid-token dots such as "example.com" or "e.g.".
    if (/[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next)) return false;
    // Only treat period as a boundary at end of string or before whitespace.
    return next === "" || /\s/.test(next);
  }
  return false;
}

/**
 * Returns the [start, end) range of the full source sentence(s) containing
 * the span [spanStart, spanEnd).
 */
export function getSentenceRange(
  text: string,
  spanStart: number,
  spanEnd: number,
): { start: number; end: number } {
  const clampedStart = Math.max(0, Math.min(spanStart, text.length));
  const clampedEnd = Math.max(clampedStart, Math.min(spanEnd, text.length));

  let start = clampedStart;
  while (start > 0 && !isSentenceBoundary(text, start - 1)) {
    start--;
  }
  while (start < clampedStart && /\s/.test(text[start])) {
    start++;
  }

  let end = clampedEnd;
  while (end < text.length) {
    if (text[end] === "\n") break;
    if (isSentenceBoundary(text, end)) {
      end++;
      break;
    }
    end++;
  }
  while (end > clampedEnd && /\s/.test(text[end - 1])) {
    end--;
  }

  return { start, end };
}

export function getSentenceContaining(
  text: string,
  spanStart: number,
  spanEnd: number,
): string {
  const { start, end } = getSentenceRange(text, spanStart, spanEnd);
  return text.slice(start, end);
}

function findTermMatches(
  text: string,
  kind: ReviewMatch["kind"],
  terms: readonly string[],
  offset = 0,
): ReviewMatch[] {
  if (!text || terms.length === 0) return [];

  // Normalize curly apostrophes/quotes preserving 1:1 string length for accurate indices.
  const searchable = normalizeQuotes(text);
  const uniqueTerms = [...new Set(terms.map((t) => normalizeQuotes(t.trim())).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );

  const matches: ReviewMatch[] = [];
  const seen = new Set<string>();

  for (const term of uniqueTerms) {
    const re = buildPhraseRegExp(term);
    for (const m of searchable.matchAll(re)) {
      if (m.index === undefined) continue;
      const start = m.index;
      const end = start + m[0].length;
      const key = `${start}:${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({
        kind,
        term,
        match: text.slice(start, end),
        start: offset + start,
        end: offset + end,
      });
    }
  }

  return matches.sort((a, b) => a.start - b.start || b.end - a.end);
}

export function findNegationMatches(
  text: string,
  terms: readonly string[] = DEFAULT_NEGATION_TERMS,
): ReviewMatch[] {
  return findTermMatches(text, "negation", terms);
}

export function findConditionMatches(
  text: string,
  terms: readonly string[] = DEFAULT_CONDITION_TERMS,
): ReviewMatch[] {
  return findTermMatches(text, "condition", terms);
}

/**
 * Computes review flags for a verified quote within the original request.
 * - Vague terms are checked on the quote itself.
 * - Negations and conditions are checked on the FULL source sentence(s)
 *   containing every occurrence of the quote in request.
 */
export function flagsForQuoteInRequest(
  request: string,
  quote: string | null,
  options?: {
    vagueTerms?: readonly string[];
    negationTerms?: readonly string[];
    conditionTerms?: readonly string[];
  },
): FlagSummary {
  if (!quote) {
    return { flags: [], vagueMatches: [], reviewMatches: [] };
  }

  const spans = findQuoteSpans(request, quote);
  if (spans.length === 0) {
    return { flags: [], vagueMatches: [], reviewMatches: [] };
  }

  const vagueTerms = options?.vagueTerms ?? DEFAULT_VAGUE_TERMS;
  const negationTerms = options?.negationTerms ?? DEFAULT_NEGATION_TERMS;
  const conditionTerms = options?.conditionTerms ?? DEFAULT_CONDITION_TERMS;

  const vagueMatches = findVagueTerms(quote, vagueTerms);
  const reviewMatches: ReviewMatch[] = [];
  const seenReview = new Set<string>();
  const checkedRanges = new Set<string>();

  for (const span of spans) {
    const range = getSentenceRange(request, span.start, span.end);
    const rangeKey = `${range.start}:${range.end}`;
    if (checkedRanges.has(rangeKey)) continue;
    checkedRanges.add(rangeKey);

    const sentence = request.slice(range.start, range.end);
    for (const m of findTermMatches(sentence, "negation", negationTerms, range.start)) {
      const key = `${m.kind}:${m.start}:${m.end}`;
      if (!seenReview.has(key)) {
        seenReview.add(key);
        reviewMatches.push(m);
      }
    }
    for (const m of findTermMatches(sentence, "condition", conditionTerms, range.start)) {
      const key = `${m.kind}:${m.start}:${m.end}`;
      if (!seenReview.has(key)) {
        seenReview.add(key);
        reviewMatches.push(m);
      }
    }
  }

  reviewMatches.sort((a, b) => a.start - b.start || b.end - a.end);

  const flagSet = new Set<Flag>();
  if (vagueMatches.length > 0) flagSet.add("vague");
  if (reviewMatches.some((m) => m.kind === "negation")) flagSet.add("negation");
  if (reviewMatches.some((m) => m.kind === "condition")) flagSet.add("condition");

  return {
    flags: FLAG_ORDER.filter((f) => flagSet.has(f)),
    vagueMatches,
    reviewMatches,
  };
}
