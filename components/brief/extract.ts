import type { Brief } from "@/lib/schema";
import type { ExtractionResult, ExtractorMode } from "@/components/brief/types";
import { mockExtractBrief } from "@/components/brief/mock-extract";
import { computeHighlights } from "@/components/brief/utils";

/**
 * Switch to "api" to call the real Gemini-backed POST /api/brief endpoint.
 * Defaults to "mock" so the full UI (highlights, filters, editing) works immediately.
 */
export const EXTRACTOR_MODE: ExtractorMode = "mock";

async function extractFromApi(request: string): Promise<ExtractionResult> {
  const res = await fetch("/api/brief", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ request }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(typeof data?.error === "string" ? data.error : `Extraction failed (${res.status}).`);
  }
  const brief = data as Brief;
  return { brief, highlights: computeHighlights(brief) };
}

export async function extractBrief(request: string): Promise<ExtractionResult> {
  return EXTRACTOR_MODE === "api" ? extractFromApi(request) : mockExtractBrief(request);
}
