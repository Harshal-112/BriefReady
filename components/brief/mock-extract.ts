import type { Brief, Category, Flag, Item, Question } from "@/lib/schema";
import { quoteExists } from "@/lib/verify";
import type { ExtractionResult } from "@/components/brief/types";
import { computeHighlights, SAMPLE_REQUESTS, VAGUE_RE } from "@/components/brief/utils";

const FLAG_PATTERNS: { flag: Flag; re: RegExp }[] = [
  { flag: "vague", re: new RegExp(VAGUE_RE.source, "i") },
  { flag: "negation", re: /\b(no|not|never|without)\b|n't\b/i },
  { flag: "condition", re: /\b(if|unless|only when|depending)\b/i },
];

function flagsFor(quote: string | null): Flag[] {
  if (!quote) return [];
  return FLAG_PATTERNS.filter(({ re }) => re.test(quote)).map(({ flag }) => flag);
}

function makeBrief(
  request: string,
  rawItems: { category: Category; status: Item["status"]; text: string; quote: string | null }[],
  rawQuestions: { itemId: string; text: string; priority: Question["priority"] }[],
  rawConflicts: { itemId: string; firstQuote: string; secondQuote: string }[] = [],
): Brief {
  // Enforce team rule: a Confirmed item needs an exact quote, otherwise it becomes Unclear.
  const items: Item[] = rawItems.map((raw, n) => {
    const found = raw.quote !== null && quoteExists(request, raw.quote);
    const quote = found && raw.status !== "missing" ? raw.quote : null;
    const status = raw.status === "confirmed" && !found ? "unclear" : raw.status;
    return {
      id: `i${n + 1}`,
      category: raw.category,
      status,
      text: raw.text,
      quote,
      source: "request",
      flags: flagsFor(quote),
    };
  });

  const rank = { high: 0, medium: 1, low: 2 };
  const questions: Question[] = rawQuestions
    .filter((q) => items.some((i) => i.id === q.itemId))
    .map((q, n) => ({ id: `q${n + 1}`, ...q }))
    .sort((a, b) => rank[a.priority] - rank[b.priority])
    .map((q, n) => ({ ...q, id: `q${n + 1}` }));

  const conflicts = rawConflicts
    .filter((c) => items.some((i) => i.id === c.itemId) && quoteExists(request, c.firstQuote) && quoteExists(request, c.secondQuote))
    .map((c, n) => ({ id: `c${n + 1}`, ...c, resolution: null }));

  return {
    version: 1,
    request,
    mode: "ai",
    items,
    questions,
    conflicts,
    replies: [],
    checklist: items.filter((i) => i.status === "confirmed").map((i) => ({ itemId: i.id, done: false })),
  };
}

const CURATED: Record<string, (request: string) => Brief> = {
  [SAMPLE_REQUESTS[0].id]: (request) =>
    makeBrief(
      request,
      [
        { category: "deliverable", status: "confirmed", text: "Mobile app MVP for booking appointments with doctors", quote: "mobile app MVP for booking appointments with doctors" },
        { category: "date", status: "confirmed", text: "Launch by 15 March", quote: "Launch by 15 March" },
        { category: "feature", status: "confirmed", text: "Patients get a notification if a doctor cancels", quote: "If a doctor cancels, patients should get a notification" },
        { category: "constraint", status: "confirmed", text: "Must not store card details", quote: "The app must not store card details" },
        { category: "other", status: "unclear", text: "Modern and flexible design for future features — to be confirmed", quote: "Make the design modern and flexible for future features" },
        { category: "definition_of_done", status: "missing", text: "Definition of done: To be confirmed", quote: null },
      ],
      [
        { itemId: "i5", text: "What exactly do \"modern and flexible\" mean for the design and future features?", priority: "high" },
        { itemId: "i6", text: "How will we agree the MVP is finished?", priority: "high" },
        { itemId: "i3", text: "Which notification channels should be used when a doctor cancels?", priority: "medium" },
        { itemId: "i1", text: "Which platforms (iOS, Android, or both) are in scope for the MVP?", priority: "low" },
      ],
    ),
  [SAMPLE_REQUESTS[1].id]: (request) =>
    makeBrief(
      request,
      [
        { category: "deliverable", status: "confirmed", text: "Redesign the one page company website", quote: "one page company website" },
        { category: "content", status: "confirmed", text: "Home, About and Contact pages", quote: "We need Home, About and Contact pages" },
        { category: "constraint", status: "confirmed", text: "No online payment", quote: "No online payment" },
        { category: "date", status: "unclear", text: "ASAP launch — date to be confirmed", quote: "ASAP" },
        { category: "other", status: "unclear", text: "Clean and professional look — to be confirmed", quote: "It should look clean and professional" },
        { category: "responsibility", status: "missing", text: "Content owner: To be confirmed", quote: null },
      ],
      [
        { itemId: "i3", text: "Is this a single-page site or separate Home, About and Contact pages?", priority: "high" },
        { itemId: "i4", text: "What exact launch date does \"ASAP\" mean?", priority: "high" },
        { itemId: "i6", text: "Who will write the new website copy?", priority: "high" },
        { itemId: "i5", text: "What visual references define \"clean and professional\"?", priority: "medium" },
      ],
      [{ itemId: "i3", firstQuote: "one page company website", secondQuote: "We need Home, About and Contact pages" }],
    ),
  [SAMPLE_REQUESTS[2].id]: (request) =>
    makeBrief(
      request,
      [
        { category: "deliverable", status: "unclear", text: "\"Some nice new platform\" — to be confirmed", quote: "some nice new platform" },
        { category: "other", status: "unclear", text: "Simple, user-friendly, modern experience for the team — to be confirmed", quote: "simple and user-friendly, something modern" },
        { category: "feature", status: "unclear", text: "A few reports — to be confirmed", quote: "Maybe add a few reports" },
        { category: "date", status: "unclear", text: "Flexible deadline — date to be confirmed", quote: "Deadline is flexible" },
        { category: "content", status: "missing", text: "Content owner: To be confirmed", quote: null },
        { category: "definition_of_done", status: "missing", text: "Definition of done: To be confirmed", quote: null },
      ],
      [
        { itemId: "i1", text: "What problem should the platform solve, and who is it for?", priority: "high" },
        { itemId: "i4", text: "What is the target launch date?", priority: "high" },
        { itemId: "i3", text: "Which specific reports are needed, and what data do they use?", priority: "medium" },
        { itemId: "i6", text: "How will we agree the work is finished?", priority: "medium" },
      ],
    ),
};

/** Lightweight rules-based mock for arbitrary pasted text. */
function genericMock(request: string): Brief {
  const sentences = request.match(/[^.!?\n]+[.!?]?/g)?.map((s) => s.trim()).filter((s) => s.length > 8) ?? [];
  const rawItems: { category: Category; status: Item["status"]; text: string; quote: string | null }[] = [];
  const rawQuestions: { itemId: string; text: string; priority: Question["priority"] }[] = [];

  for (const sentence of sentences.slice(0, 5)) {
    const vague = VAGUE_RE.test(sentence);
    VAGUE_RE.lastIndex = 0;
    const n = rawItems.length + 1;
    let category: Category = "deliverable";
    if (/\b(by|deadline|launch|march|april|may|june|july|august|september|october|november|december|january|february|\d{1,2})\b/i.test(sentence)) category = "date";
    else if (/\b(no|not|never|without|must not)\b|n't\b/i.test(sentence)) category = "constraint";
    else if (/\b(if|unless|when|notification|report|export)\b/i.test(sentence)) category = "feature";
    else if (/\bwho\b/i.test(sentence)) category = "responsibility";

    const status: Item["status"] = vague || /^(maybe|perhaps|something)/i.test(sentence) ? "unclear" : "confirmed";
    rawItems.push({
      category,
      status,
      text: vague ? `${sentence} — to be confirmed` : sentence,
      quote: sentence,
    });

    if (vague) {
      const match = sentence.match(new RegExp(VAGUE_RE.source, "i"));
      rawQuestions.push({
        itemId: `i${n}`,
        text: match ? `What exactly do you mean by "${match[0]}"?` : "Can you make this requirement more specific?",
        priority: category === "date" ? "high" : "medium",
      });
    }
  }

  rawItems.push({ category: "definition_of_done", status: "missing", text: "Definition of done: To be confirmed", quote: null });
  rawItems.push({ category: "content", status: "missing", text: "Content owner: To be confirmed", quote: null });
  const missingId = `i${rawItems.length - 1}`;
  rawQuestions.push({ itemId: missingId, text: "Who will provide the content and sign off on the finished work?", priority: "medium" });

  return makeBrief(request, rawItems, rawQuestions);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mock extraction with a realistic delay so the UI works without an API key.
 * Swap EXTRACTOR_MODE in components/brief/extract.ts to "api" to call POST /api/brief.
 */
export async function mockExtractBrief(request: string): Promise<ExtractionResult> {
  await wait(850 + Math.round(Math.random() * 350));
  const sample = SAMPLE_REQUESTS.find((s) => s.text === request.trim());
  const brief = sample && CURATED[sample.id] ? CURATED[sample.id](request.trim()) : genericMock(request.trim());
  return { brief, highlights: computeHighlights(brief) };
}
