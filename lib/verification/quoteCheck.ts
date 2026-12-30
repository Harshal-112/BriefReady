import type { Status } from "../schema";
import { normalizeForMatch, normalizeWithMap } from "./normalize";
import type { QuoteCheckResult, QuoteSpan } from "./types";

/**
 * Finds all occurrences of quote inside request using normalization for
 * letter case, repeated whitespace, and curly quotes only.
 * Returned [start, end) spans index into the original request string.
 */
export function findQuoteSpans(request: string, quote: string): QuoteSpan[] {
  const needle = normalizeForMatch(quote);
  if (!needle || !request) return [];

  const { normalized, starts, ends } = normalizeWithMap(request);
  if (!normalized || needle.length > normalized.length) return [];

  const spans: QuoteSpan[] = [];
  let from = 0;

  while (from <= normalized.length - needle.length) {
    const idx = normalized.indexOf(needle, from);
    if (idx === -1) break;
    const origStart = starts[idx];
    const origEnd = ends[idx + needle.length - 1];
    spans.push({
      start: origStart,
      end: origEnd,
      text: request.slice(origStart, origEnd),
    });
    from = idx + 1;
  }

  return spans;
}

/**
 * Returns true only if quote is non-empty and appears in request after
 * normalizing letter case, repeated whitespace, and curly quotes.
 */
export function quoteExists(request: string, quote: string): boolean {
  return findQuoteSpans(request, quote).length > 0;
}

/**
 * Checks one item's status against its quote and the original request.
 * - A "confirmed" item stays "confirmed" only with a non-empty quote found in request.
 * - Otherwise it is downgraded to "unclear" with a recorded reason.
 * - Never upgrades any status.
 */
export function checkItemQuote(
  request: string,
  status: Status,
  quote: string | null,
): QuoteCheckResult {
  if (status === "missing") {
    return {
      status: "missing",
      quote: null,
      verified: false,
      downgraded: false,
      reason: null,
    };
  }

  const trimmed = quote?.trim() ?? "";
  if (trimmed.length === 0) {
    if (status === "confirmed") {
      return {
        status: "unclear",
        quote: null,
        verified: false,
        downgraded: true,
        reason: "Downgraded from Confirmed to Unclear: missing or empty quote.",
      };
    }
    return {
      status: "unclear",
      quote: null,
      verified: false,
      downgraded: false,
      reason: null,
    };
  }

  const found = quoteExists(request, trimmed);
  if (!found) {
    if (status === "confirmed") {
      return {
        status: "unclear",
        quote: null,
        verified: false,
        downgraded: true,
        reason: "Downgraded from Confirmed to Unclear: quote not found in the original request.",
      };
    }
    return {
      status: "unclear",
      quote: null,
      verified: false,
      downgraded: false,
      reason: null,
    };
  }

  return {
    status,
    quote,
    verified: true,
    downgraded: false,
    reason: null,
  };
}
