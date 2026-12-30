import type { VagueTermMatch } from "./types";

/**
 * Editable list of vague terms and phrases.
 * Matching is case-insensitive and restricted to whole words or phrases.
 */
export const DEFAULT_VAGUE_TERMS: readonly string[] = [
  "modern",
  "simple",
  "ASAP",
  "soon",
  "user-friendly",
  "user friendly",
  "fast",
  "some",
  "etc.",
  "if possible",
  "quickly",
  "nice",
  "clean",
  "professional",
  "flexible",
];

const WORD_CHAR = /[A-Za-z0-9_]/;

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Builds a fresh whole-word/phrase case-insensitive RegExp for a term.
 * Handles terms ending in punctuation such as "etc." and multi-word phrases.
 */
export function buildPhraseRegExp(term: string): RegExp {
  const trimmed = term.trim();
  const body = escapeRegExp(trimmed).replace(/\s+/g, "\\s+");
  const startBoundary = WORD_CHAR.test(trimmed[0] ?? "") ? "(?<![A-Za-z0-9_])" : "";
  // Also prevent trailing word characters after punctuation-ending terms like "etc.".
  const lastChar = trimmed[trimmed.length - 1] ?? "";
  const endBoundary = WORD_CHAR.test(lastChar) || lastChar === "." ? "(?![A-Za-z0-9_])" : "";
  return new RegExp(`${startBoundary}${body}${endBoundary}`, "gi");
}

/**
 * Finds all whole-word/phrase occurrences of the given vague terms in text,
 * returning each match with its 0-based [start, end) character positions.
 */
export function findVagueTerms(
  text: string,
  terms: readonly string[] = DEFAULT_VAGUE_TERMS,
): VagueTermMatch[] {
  if (!text || terms.length === 0) return [];

  const uniqueTerms = [...new Set(terms.map((t) => t.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );

  const matches: VagueTermMatch[] = [];
  const seen = new Set<string>();

  for (const term of uniqueTerms) {
    const re = buildPhraseRegExp(term);
    for (const m of text.matchAll(re)) {
      if (m.index === undefined) continue;
      const start = m.index;
      const end = start + m[0].length;
      const key = `${start}:${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({ term, match: m[0], start, end });
    }
  }

  return matches.sort((a, b) => a.start - b.start || b.end - a.end);
}
