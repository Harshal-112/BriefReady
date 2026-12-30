import type { Brief, Flag, Status } from "../schema";

export type VagueTermMatch = {
  term: string;
  match: string;
  start: number;
  end: number;
};

export type ReviewMatch = {
  kind: "negation" | "condition";
  term: string;
  match: string;
  start: number;
  end: number;
};

export type QuoteSpan = {
  start: number;
  end: number;
  text: string;
};

export type QuoteCheckResult = {
  status: Status;
  quote: string | null;
  verified: boolean;
  downgraded: boolean;
  reason: string | null;
};

export type DowngradeRecord = {
  itemId: string;
  previousStatus: "confirmed";
  newStatus: "unclear";
  originalQuote: string | null;
  reason: string;
};

export type VerificationResult = {
  brief: Brief;
  downgrades: DowngradeRecord[];
  downgradeReasons: Record<string, string>;
};

export type FlagSummary = {
  flags: Flag[];
  vagueMatches: VagueTermMatch[];
  reviewMatches: ReviewMatch[];
};
