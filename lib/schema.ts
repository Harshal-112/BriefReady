// lib/schema.ts: the shared contract for API, UI and tests
import { z } from "zod";

export const Status = z.enum(["confirmed", "unclear", "missing"]);
export const Category = z.enum([
  "deliverable", "feature", "constraint", "date", "responsibility",
  "content", "definition_of_done", "other",
]);
export const Flag = z.enum(["vague", "negation", "condition"]);
export const Priority = z.enum(["high", "medium", "low"]);

// ---------- What Gemini must return (untrusted until checked) ----------
export const LlmOutput = z.object({
  items: z.array(z.object({
    key: z.string(), // temporary id such as "i1"
    category: Category,
    status: Status,
    text: z.string().min(1),
    quote: z.string().nullable(), // exact words from the request
  })),
  questions: z.array(z.object({
    itemKey: z.string(),
    text: z.string().min(1),
    priority: Priority,
  })),
  conflicts: z.array(z.object({
    itemKey: z.string(),
    firstQuote: z.string().min(1),
    secondQuote: z.string().min(1),
  })),
});

// ---------- What the app uses (after the quote check) ----------
export const Item = z.object({
  id: z.string(),
  category: Category,
  status: Status,
  text: z.string(),
  quote: z.string().nullable(),
  source: z.enum(["request", "client_reply", "user_edit"]),
  flags: z.array(Flag),
});

export const Question = z.object({
  id: z.string(),
  itemId: z.string(),
  text: z.string(),
  priority: Priority,
});

export const Conflict = z.object({
  id: z.string(),
  itemId: z.string(),
  firstQuote: z.string(),
  secondQuote: z.string(),
  // null = not looked at yet. Only the user sets this.
  resolution: z.enum(["keep_first", "keep_second", "keep_both", "later"]).nullable(),
});

// One client reply. If unsure is true, "after" must equal "before".
export const Reply = z.object({
  id: z.string(),
  questionId: z.string(),
  answer: z.string(),
  unsure: z.boolean(),
  before: Item,
  after: Item,
  createdAt: z.string(), // ISO date
});

export const Brief = z.object({
  version: z.literal(1), // for saved drafts
  request: z.string(), // original wording, never edited
  mode: z.enum(["ai", "rules_only"]), // rules_only = Gemini failed
  items: z.array(Item),
  questions: z.array(Question),
  conflicts: z.array(Conflict),
  replies: z.array(Reply),
  checklist: z.array(z.object({ itemId: z.string(), done: z.boolean() })),
});

// ---------- POST /api/brief ----------
export const BriefRequest = z.object({
  request: z.string().trim().min(10).max(5000),
});

export type Status = z.infer<typeof Status>;
export type Category = z.infer<typeof Category>;
export type Flag = z.infer<typeof Flag>;
export type LlmOutput = z.infer<typeof LlmOutput>;
export type Item = z.infer<typeof Item>;
export type Question = z.infer<typeof Question>;
export type Conflict = z.infer<typeof Conflict>;
export type Reply = z.infer<typeof Reply>;
export type Brief = z.infer<typeof Brief>;
export type BriefRequest = z.infer<typeof BriefRequest>;
