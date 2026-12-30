import type { Brief, Question } from "@/lib/schema";

export type PriorityValue = Question["priority"];

/** UI-only metadata kept alongside the shared Brief contract (lib/schema.ts). */
export type BriefUiMeta = {
  itemPriority: Record<string, PriorityValue>;
  itemDone: Record<string, boolean>;
  questionDone: Record<string, boolean>;
  downgradeReasons: Record<string, string>;
};

export const EMPTY_META: BriefUiMeta = {
  itemPriority: {},
  itemDone: {},
  questionDone: {},
  downgradeReasons: {},
};

export type DraftState = {
  version: 1;
  request: string;
  brief: Brief | null;
  meta: BriefUiMeta;
  savedAt: string;
};

export type HighlightedSpan = {
  start: number;
  end: number;
  text: string;
  kind: "quote" | "vague";
  /** Set for source quotes so highlights can be linked back to an extracted item. */
  itemId?: string;
};

export type ExtractorMode = "mock" | "api";

export type ExtractionResult = {
  brief: Brief;
  highlights: HighlightedSpan[];
  downgradeReasons?: Record<string, string>;
};
