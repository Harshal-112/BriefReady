// lib/verify.ts: turns untrusted model output into a checked Brief
// Delegates quote checking, review flags, verification, and fallback to lib/verification/.
import type { Brief, LlmOutput } from "./schema";
import { buildFallbackBrief, quoteExists, verifyBrief } from "./verification";

export { buildFallbackBrief, quoteExists, verifyBrief };

export function buildBrief(request: string, out: LlmOutput): Brief {
  return verifyBrief(request, out).brief;
}

// Used when Gemini fails: rule-based flags (vague, negation, condition) plus a blank checklist
export function rulesOnlyBrief(request: string): Brief {
  return buildFallbackBrief(request);
}
