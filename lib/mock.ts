// lib/mock.ts: sample data so the UI can be built before the API exists
import type { Brief, Item } from "./schema";

const request =
  "Build a modern one page website quickly. We need Home, About and Contact pages. No online payment.";

const timeline: Item = {
  id: "i3", category: "date", status: "unclear", text: "Timeline",
  quote: "quickly", source: "request", flags: ["vague"],
};

export const mockBrief: Brief = {
  version: 1,
  request,
  mode: "ai",
  items: [
    { id: "i1", category: "deliverable", status: "confirmed", text: "Home, About and Contact pages",
      quote: "We need Home, About and Contact pages", source: "request", flags: [] },
    { id: "i2", category: "constraint", status: "confirmed", text: "No online payment",
      quote: "No online payment", source: "request", flags: ["negation"] },
    timeline,
    { id: "i4", category: "content", status: "missing", text: "Who provides text and images",
      quote: null, source: "request", flags: [] },
  ],
  questions: [
    { id: "q1", itemId: "i3", text: "What date do you need the website by?", priority: "high" },
    { id: "q2", itemId: "i4", text: "Who will provide the text and images?", priority: "medium" },
  ],
  conflicts: [
    { id: "c1", itemId: "i1", firstQuote: "one page", secondQuote: "Home, About and Contact pages",
      resolution: null },
  ],
  replies: [
    // An unsure reply changes nothing: before and after are the same
    { id: "r1", questionId: "q1", answer: "Not sure yet", unsure: true,
      before: timeline, after: timeline, createdAt: "2026-12-29T09:00:00.000Z" },
  ],
  checklist: [{ itemId: "i1", done: false }, { itemId: "i2", done: false }],
};
