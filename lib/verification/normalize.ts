// Normalize only letter case, repeated whitespace, and curly quotes.

const SINGLE_QUOTE_CURLY = /[\u2018\u2019\u201A\u201B]/g;
const DOUBLE_QUOTE_CURLY = /[\u201C\u201D\u201E\u201F]/g;

export function normalizeQuotes(text: string): string {
  return text
    .replace(SINGLE_QUOTE_CURLY, "'")
    .replace(DOUBLE_QUOTE_CURLY, '"');
}

export function normalizeForMatch(text: string): string {
  return normalizeQuotes(text).toLowerCase().replace(/\s+/g, " ").trim();
}

export type NormalizedMap = {
  normalized: string;
  starts: number[];
  ends: number[];
};

/**
 * Normalizes letter case, curly quotes, and repeated whitespace (trimmed)
 * while tracking the exact original [start, end) character range for each
 * emitted normalized character.
 */
export function normalizeWithMap(text: string): NormalizedMap {
  let normalized = "";
  const starts: number[] = [];
  const ends: number[] = [];

  let i = 0;
  // Skip leading whitespace.
  while (i < text.length && /\s/.test(text[i])) i++;

  let pendingWsStart: number | null = null;
  let pendingWsEnd = 0;

  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (pendingWsStart === null) pendingWsStart = i;
      pendingWsEnd = i + 1;
      i++;
      continue;
    }

    if (pendingWsStart !== null) {
      normalized += " ";
      starts.push(pendingWsStart);
      ends.push(pendingWsEnd);
      pendingWsStart = null;
    }

    const mapped = normalizeQuotes(ch).toLowerCase();
    for (let j = 0; j < mapped.length; j++) {
      normalized += mapped[j];
      starts.push(i);
      ends.push(i + 1);
    }
    i++;
  }

  // Trailing whitespace is intentionally dropped (pendingWsStart ignored).
  return { normalized, starts, ends };
}
