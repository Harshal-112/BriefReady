import type { Brief } from "@/lib/schema";
import type { ExtractionResult, ExtractorMode } from "@/components/brief/types";
import { mockExtractBrief } from "@/components/brief/mock-extract";
import { computeHighlights } from "@/components/brief/utils";

/**
 * Switch to "api" to call the real Gemini-backed POST /api/brief endpoint.
 * Defaults to "mock" so the full UI (highlights, filters, editing) works immediately.
 */
export const EXTRACTOR_MODE: ExtractorMode = "api";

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
  const rawReasons = data?.verification?.downgradeReasons;
  const downgradeReasons: Record<string, string> =
    rawReasons && typeof rawReasons === "object" && !Array.isArray(rawReasons)
      ? Object.fromEntries(
          Object.entries(rawReasons).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        )
      : {};
  const { verification: _verification, ...briefData } = (data ?? {}) as Record<string, unknown>;
  void _verification;
  const brief = briefData as Brief;
  return { brief, highlights: computeHighlights(brief), downgradeReasons };
}

export async function extractBrief(request: string): Promise<ExtractionResult> {
  return EXTRACTOR_MODE === "api" ? extractFromApi(request) : mockExtractBrief(request);
}
