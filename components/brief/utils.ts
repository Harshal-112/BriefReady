import type { Brief, Conflict, Item, Question } from "@/lib/schema";
import type { BriefUiMeta, HighlightedSpan, PriorityValue } from "@/components/brief/types";

export const DRAFT_KEY = "briefready:draft:v1";

export const STATUS_LABEL: Record<Item["status"], string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

export const PRIORITY_LABEL: Record<PriorityValue, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const RESOLUTION_LABEL: Record<NonNullable<Conflict["resolution"]>, string> = {
  keep_first: "Keep first",
  keep_second: "Keep second",
  keep_both: "Keep both",
  later: "Decide later",
};

export const SAMPLE_REQUESTS = [
  {
    id: "mobile-mvp",
    label: "Mobile App MVP",
    text: "We need a mobile app MVP for booking appointments with doctors. Launch by 15 March. If a doctor cancels, patients should get a notification. The app must not store card details. Make the design modern and flexible for future features.",
  },
  {
    id: "website-redesign",
    label: "Website Redesign",
    text: "Redesign our one page company website ASAP. We need Home, About and Contact pages. It should look clean and professional. No online payment. Who will write the new copy is still open.",
  },
  {
    id: "vague-brief",
    label: "Vague Brief",
    text: "We want some nice new platform soon. Make it simple and user-friendly, something modern that our team can use. Maybe add a few reports. Deadline is flexible.",
  },
] as const;

// Extended vague-word list; includes lib/verify.ts's terms plus common client vagueness.
export const VAGUE_RE = /\b(modern|simple|asap|quickly|soon|nice|clean|professional|user[- ]friendly|flexible|some)\b/gi;

const clean = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Compute linked source-quote spans and vague-word spans for the original request. */
export function computeHighlights(brief: Brief): HighlightedSpan[] {
  const spans: HighlightedSpan[] = [];
  const quotes: { text: string; itemId?: string }[] = [];

  for (const item of brief.items) {
    if (item.quote) quotes.push({ text: item.quote, itemId: item.id });
  }
  for (const conflict of brief.conflicts) {
    quotes.push({ text: conflict.firstQuote, itemId: conflict.itemId });
    quotes.push({ text: conflict.secondQuote, itemId: conflict.itemId });
  }

  const seen = new Set<string>();
  for (const q of quotes) {
    const text = clean(q.text);
    if (text.length < 2) continue;
    const key = `${text}::${q.itemId ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const re = new RegExp(escapeRegExp(text).replace(/\s+/g, "\\s+"), "gi");
    for (const m of brief.request.matchAll(re)) {
      if (m.index === undefined) continue;
      spans.push({
        start: m.index,
        end: m.index + m[0].length,
        text: m[0],
        kind: "quote",
        itemId: q.itemId,
      });
    }
  }

  for (const m of brief.request.matchAll(VAGUE_RE)) {
    if (m.index === undefined) continue;
    spans.push({ start: m.index, end: m.index + m[0].length, text: m[0], kind: "vague" });
  }

  spans.sort(
    (a, b) =>
      a.start - b.start ||
      (a.kind === "quote" ? 0 : 1) - (b.kind === "quote" ? 0 : 1) ||
      b.end - b.start - (a.end - a.start),
  );

  const merged: HighlightedSpan[] = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (!last || s.start >= last.end) {
      merged.push({ ...s });
    } else if (s.kind === "quote" && last.kind === "vague") {
      merged[merged.length - 1] = {
        ...s,
        start: Math.min(s.start, last.start),
        end: Math.max(s.end, last.end),
        text: brief.request.slice(Math.min(s.start, last.start), Math.max(s.end, last.end)),
      };
    }
  }
  return merged;
}

export function isItemDone(itemId: string, brief: Brief, meta: BriefUiMeta): boolean {
  return meta.itemDone[itemId] ?? brief.checklist.find((c) => c.itemId === itemId)?.done ?? false;
}

export function checklistEntries(brief: Brief, meta: BriefUiMeta) {
  const items = brief.items.map((item) => ({
    kind: "item" as const,
    id: item.id,
    text: item.text,
    done: isItemDone(item.id, brief, meta),
    status: item.status,
  }));
  const questions = brief.questions.map((q) => ({
    kind: "question" as const,
    id: q.id,
    text: q.text,
    done: meta.questionDone[q.id] ?? false,
    status: undefined,
  }));
  return [...items, ...questions];
}

export function formatBriefMarkdown(brief: Brief, meta?: BriefUiMeta): string {
  const lines: string[] = [
    "# Client brief",
    "",
    `Mode: ${brief.mode === "ai" ? "AI-assisted" : "Rules-only fallback"}`,
    "",
    "## Original request",
    brief.request,
    "",
    "## Requirements",
  ];

  for (const item of brief.items) {
    const checked =
      (meta ? isItemDone(item.id, brief, meta) : brief.checklist.find((c) => c.itemId === item.id)?.done)
        ? "x"
        : " ";
    const priority = meta?.itemPriority[item.id];
    const priorityText = priority ? `, ${PRIORITY_LABEL[priority]} priority` : "";
    lines.push(`- [${checked}] **${STATUS_LABEL[item.status]}**${priorityText} (${item.category}): ${item.text}`);
    if (item.quote) lines.push(`  - Quote: "${item.quote}"`);
    if (item.source === "client_reply") lines.push("  - Source: client reply");
    if (item.flags.length) lines.push(`  - Flags: ${item.flags.join(", ")}`);
  }

  const replies = brief.replies ?? [];
  const questionLabel = (questionId: string) =>
    brief.questions.find((q) => q.id === questionId)?.text ?? `Question ${questionId} (removed)`;

  lines.push("", "## Questions");
  if (brief.questions.length === 0) lines.push("None.");
  for (const [i, q] of brief.questions.entries()) {
    const item = brief.items.find((it) => it.id === q.itemId);
    const checked = meta?.questionDone[q.id] ? "x" : " ";
    lines.push(
      `${i + 1}. [${checked}] **${PRIORITY_LABEL[q.priority]} priority**: ${q.text}${item ? ` (Requirement: ${item.text})` : ""}`,
    );
    const questionReplies = replies.filter((r) => r.questionId === q.id);
    if (questionReplies.length === 0) {
      lines.push("   - Answers so far: None yet.");
    } else {
      questionReplies.forEach((r, idx) => {
        const tag = r.unsure ? "Client is unsure, No change" : `updates ${r.after.id}`;
        lines.push(`   - Answer ${idx + 1} (${tag}): "${r.answer}"`);
      });
    }
  }

  lines.push("", "## Client unsure responses");
  const unsureReplies = replies.filter((r) => r.unsure);
  if (unsureReplies.length === 0) lines.push("None.");
  for (const r of unsureReplies) {
    lines.push(
      `- "${questionLabel(r.questionId)}" — Client's answer: "${r.answer}" (Client is unsure; affected item ${r.after.id}: No change)`,
    );
  }

  lines.push("", "## Reply history");
  if (replies.length === 0) lines.push("None.");
  for (const [i, r] of replies.entries()) {
    lines.push(`${i + 1}. Reply ${r.id} (${r.createdAt})`);
    lines.push(`   - Original question: ${questionLabel(r.questionId)}`);
    lines.push(`   - Client's answer: "${r.answer}"${r.unsure ? " (Client is unsure)" : ""}`);
    lines.push(`   - Affected item: ${r.after.id} (${r.after.category})`);
    if (r.unsure) {
      lines.push("   - Item modification: No change");
    } else {
      lines.push(
        `   - Previous status: ${STATUS_LABEL[r.before.status]} → Updated status: ${STATUS_LABEL[r.after.status]}`,
      );
      lines.push(`   - Previous text: ${r.before.text} → Updated text: ${r.after.text}`);
    }
  }

  lines.push("", "## Conflicts");
  if (brief.conflicts.length === 0) lines.push("None.");
  for (const [i, c] of brief.conflicts.entries()) {
    const state = c.resolution ? RESOLUTION_LABEL[c.resolution] : "Unresolved";
    lines.push(`${i + 1}. "${c.firstQuote}" vs "${c.secondQuote}" — ${state}`);
    lines.push(`   - Affected item: ${c.itemId}`);
    lines.push(
      `   - Choices: Keep first, Keep second, Keep both, Decide later. Resolution: ${c.resolution ? RESOLUTION_LABEL[c.resolution] : "Unresolved (user has not chosen yet)"}`,
    );
  }

  return lines.join("\n");
}

export function formatQuestionsText(brief: Brief, meta?: BriefUiMeta): string {
  if (brief.questions.length === 0) return "No open questions.";
  return brief.questions
    .map((q: Question, i) => {
      const item = brief.items.find((it) => it.id === q.itemId);
      const checked = meta?.questionDone[q.id] ? "x" : " ";
      return `${i + 1}. [${checked}] [${PRIORITY_LABEL[q.priority]} priority] ${q.text}${item ? ` (Re: ${item.text})` : ""}`;
    })
    .join("\n");
}
