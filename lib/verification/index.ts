export type {
  DowngradeRecord,
  FlagSummary,
  QuoteCheckResult,
  QuoteSpan,
  ReviewMatch,
  VagueTermMatch,
  VerificationResult,
} from "./types";

export { normalizeForMatch, normalizeQuotes, normalizeWithMap } from "./normalize";
export { buildPhraseRegExp, DEFAULT_VAGUE_TERMS, escapeRegExp, findVagueTerms } from "./vagueTerms";
export { checkItemQuote, findQuoteSpans, quoteExists } from "./quoteCheck";
export {
  DEFAULT_CONDITION_TERMS,
  DEFAULT_NEGATION_TERMS,
  findConditionMatches,
  findNegationMatches,
  flagsForQuoteInRequest,
  getSentenceContaining,
  getSentenceRange,
} from "./reviewFlags";
export { buildFallbackBrief } from "./fallback";
export { verifyBrief } from "./verifyBrief";
