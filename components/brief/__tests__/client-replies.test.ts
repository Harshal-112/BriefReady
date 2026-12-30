import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { DraftState } from "@/components/brief/types";
import type { Brief, Conflict } from "@/lib/schema";
import { applyReply, resolveConflict } from "@/lib/replies";
import { QuestionReplyForm } from "@/components/brief/question-reply-form";
import { ReplyHistoryPanel } from "@/components/brief/reply-history-panel";
import { EMPTY_META } from "@/components/brief/types";
import { DRAFT_KEY, formatBriefMarkdown } from "@/components/brief/utils";

type DraftStoreModule = typeof import("@/components/brief/draft-store");

function makeBrief(): Brief {
  return {
    version: 1,
    request: "Build a modern site quickly. No online payment. One page only. Separate Home and About pages.",
    mode: "ai",
    items: [
      {
        id: "i1",
        category: "date",
        status: "unclear",
        text: "Timeline — to be confirmed",
        quote: "quickly",
        source: "request",
        flags: ["vague"],
      },
      {
        id: "i2",
        category: "constraint",
        status: "confirmed",
        text: "No online payment",
        quote: "No online payment",
        source: "request",
        flags: ["negation"],
      },
      {
        id: "i3",
        category: "content",
        status: "missing",
        text: "Content owner: To be confirmed",
        quote: null,
        source: "request",
        flags: [],
      },
      {
        id: "i4",
        category: "deliverable",
        status: "unclear",
        text: "Page structure — to be confirmed",
        quote: "One page only",
        source: "request",
        flags: [],
      },
    ],
    questions: [
      { id: "q1", itemId: "i1", text: "What exact launch date does quickly mean?", priority: "high" },
      { id: "q2", itemId: "i3", text: "Who will write the new website copy?", priority: "high" },
      { id: "q3", itemId: "i4", text: "Should the site be one page or multiple pages?", priority: "medium" },
    ],
    conflicts: [
      {
        id: "c1",
        itemId: "i4",
        firstQuote: "One page only",
        secondQuote: "Separate Home and About pages",
        resolution: null,
      },
      {
        id: "c2",
        itemId: "i1",
        firstQuote: "Build a modern site quickly",
        secondQuote: "quickly",
        resolution: null,
      },
    ],
    replies: [],
    checklist: [{ itemId: "i2", done: false }],
  };
}

/** Strip markup and decode the entities React emits so copy assertions read like visible text. */
function visibleText(html: string): string {
  return html
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

class MemoryStorage {
  private data = new Map<string, string>();
  readonly writtenKeys: string[] = [];

  get length() {
    return this.data.size;
  }
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.writtenKeys.push(key);
    this.data.set(key, String(value));
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  clear() {
    this.data.clear();
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
}

describe("applyReply (client reply updates)", () => {
  it("applies a normal reply to the linked item, returns a new Brief and appends history", () => {
    const brief = makeBrief();
    const snapshotBefore = structuredClone(brief);
    const next = applyReply(brief, "q1", "  Launch on 20 April 2027  ", false);

    expect(next).not.toBe(brief);
    expect(brief).toEqual(snapshotBefore); // original brief not mutated

    const item = next.items.find((i) => i.id === "i1")!;
    expect(item.status).toBe("confirmed");
    expect(item.quote).toBe("Launch on 20 April 2027");
    expect(item.source).toBe("client_reply");
    expect(item.text).toBe("Timeline — to be confirmed | Client: Launch on 20 April 2027");

    expect(next.replies).toHaveLength(1);
    const reply = next.replies[0];
    expect(reply.questionId).toBe("q1");
    expect(reply.answer).toBe("Launch on 20 April 2027");
    expect(reply.unsure).toBe(false);
    expect(reply.before).toEqual(snapshotBefore.items[0]);
    expect(reply.after).toEqual(item);
    expect(reply.createdAt).toBeTruthy();

    // Only the linked item changes; other items, questions, and conflicts are untouched.
    expect(next.items.find((i) => i.id === "i2")).toEqual(brief.items[1]);
    expect(next.items.find((i) => i.id === "i3")).toEqual(brief.items[2]);
    expect(next.questions).toEqual(brief.questions);
    expect(next.conflicts).toEqual(brief.conflicts);
    expect(next.checklist.some((c) => c.itemId === "i1")).toBe(true);
    expect(next.checklist.find((c) => c.itemId === "i2")?.done).toBe(false);
  });

  it("records an unsure reply without modifying the item or checklist", () => {
    const brief = makeBrief();
    const next = applyReply(brief, "q2", "Client is unsure", true);

    expect(next.replies).toHaveLength(1);
    const reply = next.replies[0];
    expect(reply.unsure).toBe(true);
    expect(reply.before).toEqual(reply.after);
    expect(next.items.find((i) => i.id === "i3")).toEqual(brief.items.find((i) => i.id === "i3"));
    expect(next.checklist).toEqual(brief.checklist);
    expect(next.conflicts).toEqual(brief.conflicts);
  });

  it("treats unsure phrases in the answer text as unsure even when the checkbox is false", () => {
    const brief = makeBrief();
    const next = applyReply(brief, "q1", "Not sure yet, maybe next week", false);

    expect(next.replies[0].unsure).toBe(true);
    expect(next.replies[0].after).toEqual(next.replies[0].before);
    expect(next.items[0]).toEqual(brief.items[0]);
  });

  it("supports multiple replies to the same question with chained before → after snapshots", () => {
    const brief = makeBrief();
    const b1 = applyReply(brief, "q1", "Launch mid-April", false);
    const b2 = applyReply(b1, "q1", "Launch 15 April", false);
    const b3 = applyReply(b2, "q2", "Client is unsure", true);

    expect(b3.replies.map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
    expect(b3.replies.map((r) => r.questionId)).toEqual(["q1", "q1", "q2"]);

    expect(b3.replies[0].before.text).toBe("Timeline — to be confirmed");
    expect(b3.replies[0].after.text).toBe("Timeline — to be confirmed | Client: Launch mid-April");
    expect(b3.replies[1].before.text).toBe(b3.replies[0].after.text);
    expect(b3.replies[1].after.text).toBe("Timeline — to be confirmed | Client: Launch 15 April");
    expect(b3.replies[2].unsure).toBe(true);
    expect(b3.replies[2].before.text).toBe("Content owner: To be confirmed");
    expect(b3.items[0].text).toBe("Timeline — to be confirmed | Client: Launch 15 April");
  });

  it("returns the unchanged brief for empty answers or unknown questions", () => {
    const brief = makeBrief();
    expect(applyReply(brief, "q1", "   ", false)).toBe(brief);
    expect(applyReply(brief, "missing-question", "Hello", false)).toBe(brief);
  });
});

describe("draft-store persistence (existing storage, refresh survival, conflict choices)", () => {
  let storage: MemoryStorage;
  const originalWindow = globalThis.window;
  const originalLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  const loadStore = async (): Promise<DraftStoreModule> => import("@/components/brief/draft-store");

  beforeEach(() => {
    storage = new MemoryStorage();
    Object.defineProperty(globalThis, "localStorage", {
      value: storage,
      configurable: true,
      writable: true,
    });
    (globalThis as { window?: unknown }).window = {
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    vi.useFakeTimers();
    vi.resetModules();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.resetModules();
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
    if (originalLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, "localStorage", {
        value: originalLocalStorage,
        configurable: true,
        writable: true,
      });
    }
  });

  const buildDraft = (brief: Brief): DraftState => ({
    version: 1,
    request: brief.request,
    brief,
    meta: {
      ...EMPTY_META,
      itemPriority: { i1: "high" },
      questionDone: { q3: true },
      downgradeReasons: { i1: "Vague term" },
    },
    savedAt: "",
  });

  it("persists replies, item updates, meta and conflict choices in the existing DRAFT_KEY across refresh", async () => {
    const store1 = await loadStore();
    let brief = makeBrief();
    brief = applyReply(brief, "q1", "Launch on 1 May 2027", false);
    brief = applyReply(brief, "q2", "Client will check and revert", true);
    brief = resolveConflict(brief, "c1", "keep_second");
    const conflictChoice: Conflict["resolution"] = brief.conflicts[0].resolution;
    expect(conflictChoice).toBe("keep_second");

    store1.saveDraft(buildDraft(brief));
    vi.advanceTimersByTime(350); // let the 300ms debounce flush to localStorage

    expect(storage.getItem(DRAFT_KEY)).not.toBeNull();
    // Only the existing single draft key is used — no separate reply storage.
    expect(new Set(storage.writtenKeys)).toEqual(new Set([DRAFT_KEY]));

    // Simulate a page refresh: module memory (cached) is discarded, localStorage remains.
    vi.resetModules();
    const store2 = await loadStore();
    expect(store2.getDraftSnapshot()).not.toBeNull(); // read back from localStorage
    const restored = store2.parseDraft(store2.getDraftSnapshot());

    expect(restored.brief?.replies).toHaveLength(2);
    expect(restored.brief?.replies[0].answer).toBe("Launch on 1 May 2027");
    expect(restored.brief?.replies[0].before.status).toBe("unclear");
    expect(restored.brief?.replies[0].after.status).toBe("confirmed");
    expect(restored.brief?.replies[1].unsure).toBe(true);
    expect(restored.brief?.replies[1].before).toEqual(restored.brief?.replies[1].after);
    expect(restored.brief?.items.find((i) => i.id === "i1")?.text).toContain("Launch on 1 May 2027");
    expect(restored.brief?.items.find((i) => i.id === "i3")?.status).toBe("missing");
    expect(restored.brief?.conflicts[0].resolution).toBe("keep_second");
    expect(restored.brief?.conflicts[1].resolution).toBeNull();
    expect(restored.meta.questionDone).toEqual({ q3: true });
    expect(restored.meta.downgradeReasons).toEqual({ i1: "Vague term" });

    // Replies added after a refresh do not clobber prior conflict choices.
    const afterMore = resolveConflict(
      applyReply(restored.brief!, "q1", "Actually 8 May 2027", false),
      "c2",
      "later",
    );
    store2.saveDraft({ ...restored, brief: afterMore });
    vi.advanceTimersByTime(350);

    vi.resetModules();
    const store3 = await loadStore();
    const restoredAgain = store3.parseDraft(store3.getDraftSnapshot());
    expect(restoredAgain.brief?.replies).toHaveLength(3);
    expect(restoredAgain.brief?.conflicts.map((c) => c.resolution)).toEqual(["keep_second", "later"]);
  });

  it("pagehide flushes pending debounced saves so an immediate reload keeps replies", async () => {
    const listeners: Record<string, () => void> = {};
    (globalThis as { window?: unknown }).window = {
      addEventListener: (event: string, cb: () => void) => {
        listeners[event] = cb;
      },
      removeEventListener: () => {},
    };

    const store1 = await loadStore();
    const unsubscribe = store1.subscribeDraft(() => {});
    const brief = applyReply(makeBrief(), "q1", "Launch Friday", false);
    store1.saveDraft(buildDraft(brief));
    expect(storage.getItem(DRAFT_KEY)).toBeNull(); // still inside 300ms debounce

    listeners.pagehide?.(); // browser flush before unload
    expect(storage.getItem(DRAFT_KEY)).not.toBeNull();
    unsubscribe();
  });

  it("normalizes legacy drafts without replies and ignores malformed storage payloads", async () => {
    const store = await loadStore();
    const legacyBrief = { ...makeBrief() } as Partial<Brief>;
    delete legacyBrief.replies;

    const parsed = store.parseDraft(
      JSON.stringify({ version: 1, request: legacyBrief.request, brief: legacyBrief, savedAt: "" }),
    );
    expect(parsed.brief).not.toBeNull();
    expect(parsed.brief?.replies).toEqual([]);
    expect(() => applyReply(parsed.brief!, "q1", "20 April", false)).not.toThrow();

    expect(store.parseDraft("{not valid json").brief).toBeNull();
    expect(store.parseDraft(null).brief).toBeNull();

    store.clearStoredDraft();
    expect(storage.getItem(DRAFT_KEY)).toBeNull();
  });
});

describe("QuestionReplyForm markup", () => {
  it("renders an associated answer textarea, 'Client is unsure' checkbox and 'Save reply' submit button", () => {
    const html = renderToStaticMarkup(
      createElement(QuestionReplyForm, {
        questionId: "q1",
        questionText: "What exact launch date does quickly mean?",
        replyCount: 2,
        onSave: () => ({ ok: true as const, unsure: false }),
      }),
    );
    const text = visibleText(html);

    expect(text).toContain("Client answer");
    expect(text).toContain("Client is unsure");
    expect(text).toContain("Save reply");
    expect(text).toContain("2 replies saved");
    expect(html).toContain('for="client-answer-q1"');
    expect(html).toContain('id="client-answer-q1"');
    expect(html).toContain('for="client-unsure-q1"');
    expect(html).toContain('id="client-unsure-q1"');
    expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*>/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>/);
    expect(html).toContain('aria-label="Reply to question: What exact launch date does quickly mean?"');
  });
});

describe("ReplyHistoryPanel rendering", () => {
  const liBlocks = (html: string) => html.match(/<li\b[^>]*>[\s\S]*?<\/li>/g) ?? [];

  it("shows an empty state before any client replies are saved", () => {
    const html = renderToStaticMarkup(createElement(ReplyHistoryPanel, { brief: makeBrief() }));
    expect(visibleText(html)).toContain("Reply history (0)");
    expect(visibleText(html)).toContain("No client replies saved yet.");
  });

  it("renders question, answer, affected item, previous/updated status and before → after text", () => {
    const brief = applyReply(makeBrief(), "q1", "20 April 2027", false);
    const html = renderToStaticMarkup(createElement(ReplyHistoryPanel, { brief }));
    const cards = liBlocks(html);
    const text = visibleText(html);

    expect(cards).toHaveLength(1);
    const cardText = visibleText(cards[0]!);
    expect(text).toContain("Reply history (1)");
    expect(cardText).toContain("Original question");
    expect(cardText).toContain("What exact launch date does quickly mean?");
    expect(cardText).toContain("Client's answer");
    expect(cardText).toContain("20 April 2027");
    expect(cardText).toContain("Affected item");
    expect(cardText).toContain("i1");
    expect(cardText).toContain("Previous status");
    expect(cardText).toContain("Updated status");
    expect(cardText).toContain("Unclear");
    expect(cardText).toContain("Confirmed");
    expect(cardText).toContain("Previous text");
    expect(cardText).toContain("Updated text");
    expect(cardText).toContain("Timeline — to be confirmed");
    expect(cardText).toContain("Timeline — to be confirmed | Client: 20 April 2027");
    expect(cardText).toContain("before → after");
  });

  it("displays 'No change' instead of an item modification for unsure replies", () => {
    let brief = applyReply(makeBrief(), "q1", "20 April 2027", false);
    brief = applyReply(brief, "q2", "Client needs to ask their manager", true);
    const html = renderToStaticMarkup(createElement(ReplyHistoryPanel, { brief }));
    const cards = liBlocks(html);
    expect(cards).toHaveLength(2);

    const normalText = visibleText(cards[0]!);
    expect(normalText).toContain("Previous status");
    expect(normalText).toContain("Updated text");

    const unsureText = visibleText(cards[1]!);
    expect(unsureText).toContain("Client is unsure");
    expect(unsureText).toContain("Client needs to ask their manager");
    expect(unsureText).toContain("Affected item");
    expect(unsureText).toContain("No change");
    expect(unsureText).not.toContain("Previous status");
    expect(unsureText).not.toContain("Previous text");
    expect(unsureText).not.toContain("Updated text");
  });

  it("keeps history for questions later removed from the brief and never renders answers as HTML", () => {
    let brief = applyReply(makeBrief(), "q2", '<script>alert("xss")</script><b>bold</b>', false);
    brief = { ...brief, questions: brief.questions.filter((q) => q.id !== "q2") };
    const html = renderToStaticMarkup(createElement(ReplyHistoryPanel, { brief }));

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>bold</b>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;bold&lt;/b&gt;");
    expect(visibleText(html)).toContain("Question q2 (no longer in this brief)");
  });
});

describe("formatBriefMarkdown (Copy Brief)", () => {
  it("includes questions and answers, unsure responses, reply history, item changes and conflict choices", () => {
    let brief = makeBrief();
    brief = applyReply(brief, "q1", "20 April 2027", false);
    brief = applyReply(brief, "q1", "25 April 2027", false);
    brief = applyReply(brief, "q2", "Client is unsure", true);
    brief = resolveConflict(brief, "c1", "keep_first");

    const md = formatBriefMarkdown(brief, EMPTY_META);

    // Original request and requirements (with client-reply item updates).
    expect(md).toContain("## Original request");
    expect(md).toContain(brief.request);
    expect(md).toContain("## Requirements");
    expect(md).toContain("**Confirmed** (date): Timeline — to be confirmed | Client: 25 April 2027");
    expect(md).toContain("Source: client reply");

    // Questions and answers grouped under each question.
    expect(md).toContain("## Questions");
    const questionsSection = md.split("## Questions")[1].split("## Client unsure responses")[0];
    const q1Part = questionsSection.split("2. [")[0];
    expect(q1Part).toContain("What exact launch date does quickly mean?");
    expect(q1Part).toContain('Answer 1 (updates i1): "20 April 2027"');
    expect(q1Part).toContain('Answer 2 (updates i1): "25 April 2027"');
    expect(q1Part).not.toContain("Client is unsure");
    expect(questionsSection).toContain("Client is unsure, No change");

    // Explicit client unsure section.
    const unsureSection = md.split("## Client unsure responses")[1].split("## Reply history")[0];
    expect(unsureSection).toContain("Who will write the new website copy?");
    expect(unsureSection).toContain("Client is unsure");
    expect(unsureSection).toContain("No change");

    // Reply history with before → after status and text, and No change for unsure.
    const historySection = md.split("## Reply history")[1].split("## Conflicts")[0];
    expect(historySection).toContain("Original question: What exact launch date does quickly mean?");
    expect(historySection).toContain("Previous status: Unclear → Updated status: Confirmed");
    expect(historySection).toContain("Previous status: Confirmed → Updated status: Confirmed");
    expect(historySection).toContain(
      "Previous text: Timeline — to be confirmed → Updated text: Timeline — to be confirmed | Client: 20 April 2027",
    );
    expect(historySection).toContain(
      "Previous text: Timeline — to be confirmed | Client: 20 April 2027 → Updated text: Timeline — to be confirmed | Client: 25 April 2027",
    );
    expect(historySection).toContain("Item modification: No change");

    // Conflict choices and resolutions (both user-resolved and still-unresolved).
    expect(md).toContain("## Conflicts");
    expect(md).toContain("Choices: Keep first, Keep second, Keep both, Decide later.");
    expect(md).toContain("Resolution: Keep first");
    expect(md).toContain("Resolution: Unresolved");
  });

  it("formats cleanly when there are no replies, no questions or no conflicts", () => {
    const md = formatBriefMarkdown(makeBrief());
    expect(md).toContain("## Client unsure responses\nNone.");
    expect(md).toContain("## Reply history\nNone.");
    expect(md).toContain("Answers so far: None yet.");
    expect(md).toContain("Unresolved");

    const bare: Brief = { ...makeBrief(), questions: [], conflicts: [], replies: [] };
    const bareMd = formatBriefMarkdown(bare);
    expect(bareMd).toContain("## Questions\nNone.");
    expect(bareMd).toContain("## Conflicts\nNone.");
  });
});
