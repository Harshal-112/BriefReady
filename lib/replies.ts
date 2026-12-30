// lib/replies.ts: client-answer history and conflict resolution (no AI calls)
import type { Brief, Conflict, Item } from "./schema";

const UNSURE = /\b(not sure|unsure|maybe|perhaps|don't know|do not know|not decided|will decide|let me check|tbd)\b/i;

// Records a client reply against a question. Returns a new Brief.
export function applyReply(brief: Brief, questionId: string, answer: string, unsure = false): Brief {
  const text = answer.trim();
  const question = brief.questions.find((q) => q.id === questionId);
  const before = brief.items.find((i) => i.id === question?.itemId);
  if (!text || !before) return brief;

  const isUnsure = unsure || UNSURE.test(text.replace(/’/g, "'"));
  const after: Item = isUnsure
    ? before // an unsure reply changes nothing
    : { ...before, status: "confirmed", source: "client_reply", quote: text,
        text: `${before.text.split(" | Client: ")[0]} | Client: ${text}`, flags: [] };

  const listed = brief.checklist.some((c) => c.itemId === after.id);
  return {
    ...brief,
    items: brief.items.map((i) => (i.id === after.id ? after : i)),
    replies: [...brief.replies, {
      id: `r${brief.replies.length + 1}`, questionId, answer: text, unsure: isUnsure,
      before, after, createdAt: new Date().toISOString(),
    }],
    checklist: isUnsure || listed ? brief.checklist : [...brief.checklist, { itemId: after.id, done: false }],
  };
}

// Only call this from a button the user clicks
export function resolveConflict(brief: Brief, conflictId: string,
  resolution: Conflict["resolution"]): Brief {
  return {
    ...brief,
    conflicts: brief.conflicts.map((c) => (c.id === conflictId ? { ...c, resolution } : c)),
  };
}