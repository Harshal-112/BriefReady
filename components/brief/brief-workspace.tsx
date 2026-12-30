"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { CheckCircle2, FileText, ListChecks, Plus, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ClosingTiles } from "@/components/ui/closing-tiles-sphere";
import { UNSPLASH_CLOSING_TILES } from "@/components/ui/closing-tiles-unsplash";
import { Snowfall } from "@/components/ui/snowfall";
import { RequestInput } from "@/components/brief/request-input";
import { PrivacyBanner } from "@/components/brief/privacy-banner";
import { OriginalRequestPane } from "@/components/brief/original-request-pane";
import { ExtractedItemCard } from "@/components/brief/extracted-item-card";
import { QuestionReplyForm, type ReplySaveResult } from "@/components/brief/question-reply-form";
import { ReplyHistoryPanel } from "@/components/brief/reply-history-panel";
import { ConflictsPanel } from "@/components/brief/conflicts-panel";
import { CopyActions } from "@/components/brief/copy-actions";
import { SkeletonLoader } from "@/components/brief/skeleton-loader";
import { Toast } from "@/components/brief/toast";
import { useDraftStorage } from "@/components/brief/use-draft-storage";
import { EXTRACTOR_MODE, extractBrief } from "@/components/brief/extract";
import { EMPTY_META, type PriorityValue } from "@/components/brief/types";
import {
  checklistEntries,
  computeHighlights,
  formatBriefMarkdown,
  formatQuestionsText,
  isItemDone,
  STATUS_LABEL,
} from "@/components/brief/utils";
import { applyReply } from "@/lib/replies";
import type { Brief, Conflict, Item, Reply } from "@/lib/schema";

const SPRING = { type: "spring" as const, stiffness: 350, damping: 30 };
const STAGGER = { hidden: {}, visible: { transition: { staggerChildren: 0.04 } } };
type StatusFilter = "all" | Item["status"];
const FILTERS: StatusFilter[] = ["all", "confirmed", "unclear", "missing"];

export function BriefWorkspace() {
  const { draft, save, reset, justSaved } = useDraftStorage();
  const { request, brief, meta } = draft;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"original" | "extracted">("extracted");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [copied, setCopied] = useState<"brief" | "questions" | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    abortRef.current?.abort();
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 2200);
  }, []);

  const highlight = useMemo(() => (brief ? computeHighlights(brief) : []), [brief]);
  const labelsById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of brief?.items ?? []) map[item.id] = item.text;
    for (const q of brief?.questions ?? []) map[q.id] = q.text;
    return map;
  }, [brief]);
  const activeItemId = hoveredItemId ?? selectedItemId;

  const updateBrief = useCallback(
    (updater: (current: Brief) => Brief) =>
      save((current) => (current.brief ? { ...current, brief: updater(current.brief) } : current)),
    [save],
  );

  const extract = useCallback(async () => {
    const text = request.trim();
    if (text.length < 10) {
      setError("Enter at least 10 characters of the client request to extract a brief.");
      return;
    }
    if (loading) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const result = await extractBrief(text);
      save((current) => ({
        ...current,
        request: text,
        brief: result.brief,
        meta: { ...EMPTY_META, downgradeReasons: result.downgradeReasons ?? {} },
      }));
      setStatusFilter("all");
      setSelectedItemId(null);
      setMobileTab("extracted");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Extraction failed. Please try again.");
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }, [request, loading, save]);

  const handleToggleDone = useCallback(
    (kind: "item" | "question", id: string) => {
      save((current) => {
        if (!current.brief) return current;
        if (kind === "question") {
          return {
            ...current,
            meta: { ...current.meta, questionDone: { ...current.meta.questionDone, [id]: !current.meta.questionDone[id] } },
          };
        }
        const nextDone = !isItemDone(id, current.brief, current.meta);
        const exists = current.brief.checklist.some((c) => c.itemId === id);
        return {
          ...current,
          brief: {
            ...current.brief,
            checklist: exists
              ? current.brief.checklist.map((c) => (c.itemId === id ? { ...c, done: nextDone } : c))
              : [...current.brief.checklist, { itemId: id, done: nextDone }],
          },
          meta: { ...current.meta, itemDone: { ...current.meta.itemDone, [id]: nextDone } },
        };
      });
    },
    [save],
  );

  const handleEditText = useCallback(
    (kind: "item" | "question", id: string, text: string) =>
      updateBrief((current) =>
        kind === "item"
          ? {
              ...current,
              items: current.items.map((item) =>
                item.id === id ? { ...item, text, source: "user_edit" } : item,
              ),
            }
          : { ...current, questions: current.questions.map((q) => (q.id === id ? { ...q, text } : q)) },
      ),
    [updateBrief],
  );

  const handleChangeStatus = useCallback(
    (id: string, status: Item["status"]) =>
      updateBrief((current) => ({
        ...current,
        items: current.items.map((item) => (item.id === id ? { ...item, status } : item)),
        checklist:
          status === "confirmed" && !current.checklist.some((c) => c.itemId === id)
            ? [...current.checklist, { itemId: id, done: false }]
            : current.checklist,
      })),
    [updateBrief],
  );

  const handleChangePriority = useCallback(
    (kind: "item" | "question", id: string, priority: PriorityValue) => {
      if (kind === "question") {
        updateBrief((current) => ({
          ...current,
          questions: current.questions.map((q) => (q.id === id ? { ...q, priority } : q)),
        }));
      } else {
        save((current) => ({
          ...current,
          meta: { ...current.meta, itemPriority: { ...current.meta.itemPriority, [id]: priority } },
        }));
      }
    },
    [save, updateBrief],
  );

  const handleDelete = useCallback(
    (kind: "item" | "question", id: string) => {
      save((current) => {
        if (!current.brief) return current;
        if (kind === "question") {
          const nextDone = { ...current.meta.questionDone };
          delete nextDone[id];
          return {
            ...current,
            brief: { ...current.brief, questions: current.brief.questions.filter((q) => q.id !== id) },
            meta: { ...current.meta, questionDone: nextDone },
          };
        }
        const nextItemDone = { ...current.meta.itemDone };
        const nextPriority = { ...current.meta.itemPriority };
        const nextDowngradeReasons = { ...current.meta.downgradeReasons };
        delete nextItemDone[id];
        delete nextPriority[id];
        delete nextDowngradeReasons[id];
        return {
          ...current,
          brief: {
            ...current.brief,
            items: current.brief.items.filter((i) => i.id !== id),
            questions: current.brief.questions.filter((q) => q.itemId !== id),
            conflicts: current.brief.conflicts.filter((c) => c.itemId !== id),
            checklist: current.brief.checklist.filter((c) => c.itemId !== id),
          },
          meta: {
            ...current.meta,
            itemDone: nextItemDone,
            itemPriority: nextPriority,
            downgradeReasons: nextDowngradeReasons,
          },
        };
      });
      if (selectedItemId === id) setSelectedItemId(null);
    },
    [save, selectedItemId],
  );

  const handleAddRequirement = useCallback(() => {
    updateBrief((current) => {
      const nextNumber = current.items.reduce((max, i) => Math.max(max, Number(i.id.slice(1)) || 0), 0) + 1;
      const id = `i${nextNumber}`;
      return {
        ...current,
        items: [
          ...current.items,
          {
            id,
            category: "other",
            status: "unclear",
            text: "New requirement — To be confirmed",
            quote: null,
            source: "user_edit",
            flags: [],
          },
        ],
      };
    });
  }, [updateBrief]);

  const handleAddQuestion = useCallback(() => {
    updateBrief((current) => {
      const nextNumber = current.questions.reduce((max, q) => Math.max(max, Number(q.id.slice(1)) || 0), 0) + 1;
      const id = `q${nextNumber}`;
      const itemId = current.items[0]?.id ?? "";
      const items = current.items.length
        ? current.items
        : [
            {
              id: "i1",
              category: "other" as const,
              status: "unclear" as const,
              text: "New requirement — To be confirmed",
              quote: null,
              source: "user_edit" as const,
              flags: [],
            },
          ];
      return {
        ...current,
        items,
        questions: [
          ...current.questions,
          { id, itemId: itemId || "i1", text: "New open question — to be confirmed", priority: "medium" },
        ],
      };
    });
  }, [updateBrief]);

  const handleResolveConflict = useCallback(
    (conflictId: string, resolution: Conflict["resolution"]) =>
      updateBrief((current) => ({
        ...current,
        conflicts: current.conflicts.map((c) => (c.id === conflictId ? { ...c, resolution } : c)),
      })),
    [updateBrief],
  );

  const handleSaveReply = useCallback(
    (questionId: string, answer: string, unsure: boolean): ReplySaveResult => {
      const applied: Reply[] = [];
      save((current) => {
        if (!current.brief) return current;
        const question = current.brief.questions.find((q) => q.id === questionId);
        const item = question ? current.brief.items.find((i) => i.id === question.itemId) : undefined;
        if (!question || !item) return current;

        const nextBrief = applyReply(current.brief, questionId, answer, unsure);
        if (nextBrief.replies.length !== current.brief.replies.length) {
          const latest = nextBrief.replies[nextBrief.replies.length - 1];
          if (latest) applied.push(latest);
        }
        return applied.length ? { ...current, brief: nextBrief } : current;
      });

      const savedReply = applied[0];
      if (!savedReply) {
        return {
          ok: false,
          error:
            'Reply could not be saved. Make sure the question still exists and enter an answer or check "Client is unsure".',
        };
      }

      notify(
        savedReply.unsure
          ? "Reply saved (Client is unsure) — item unchanged"
          : "Client reply saved and item updated",
      );
      return { ok: true, unsure: savedReply.unsure };
    },
    [notify, save],
  );

  const copy = useCallback(
    async (kind: "brief" | "questions") => {
      if (!brief) return;
      const text = kind === "brief" ? formatBriefMarkdown(brief, meta) : formatQuestionsText(brief, meta);
      try {
        await navigator.clipboard.writeText(text);
        setCopied(kind);
        notify("Copied!");
        setTimeout(() => setCopied(null), 2000);
      } catch {
        setError("Clipboard access was denied. Select the text to copy manually.");
      }
    },
    [brief, meta, notify],
  );

  const resetAll = useCallback(() => {
    abortRef.current?.abort();
    reset();
    setError(null);
    setCopied(null);
    setSelectedItemId(null);
    setHoveredItemId(null);
    setStatusFilter("all");
    setLoading(false);
    notify("Draft cleared");
  }, [reset, notify]);

  const entries = useMemo(() => (brief ? checklistEntries(brief, meta) : []), [brief, meta]);
  const doneCount = entries.filter((e) => e.done).length;
  const progress = entries.length ? Math.round((doneCount / entries.length) * 100) : 0;

  const visibleItems = useMemo(
    () => (brief?.items ?? []).filter((i) => statusFilter === "all" || i.status === statusFilter),
    [brief, statusFilter],
  );
  const visibleQuestions = useMemo(
    () => (brief?.questions ?? []).filter((q) => {
      if (statusFilter === "all") return true;
      const item = brief?.items.find((i) => i.id === q.itemId);
      return item?.status === statusFilter;
    }),
    [brief, statusFilter],
  );
  const replyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of brief?.replies ?? []) {
      counts[r.questionId] = (counts[r.questionId] ?? 0) + 1;
    }
    return counts;
  }, [brief]);

  const selectEntry = useCallback(
    (kind: "item" | "question", id: string) => {
      if (kind === "item") {
        setSelectedItemId((cur) => (cur === id ? null : id));
      } else {
        const itemId = brief?.questions.find((q) => q.id === id)?.itemId ?? null;
        setSelectedItemId((cur) => (cur === itemId ? null : itemId));
      }
    },
    [brief],
  );

  if (!brief && !loading) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <div className="absolute left-1/2 top-[-16rem] h-[38rem] w-[38rem] -translate-x-1/2 rounded-full bg-white/8 blur-3xl" />
            <div className="absolute right-[-8rem] top-[28rem] h-[24rem] w-[24rem] rounded-full bg-white/5 blur-3xl" />
            <div className="absolute left-[-8rem] top-[46rem] h-[20rem] w-[20rem] rounded-full bg-cyan-300/6 blur-3xl" />
          </div>
          <Snowfall count={140} className="fixed inset-0 z-20" />
          <div className="relative z-10 flex min-h-screen flex-col">
          <SiteHeader
            hasDraft={request.length > 0}
            justSaved={justSaved}
            copied={copied}
            onCopy={copy}
            onReset={resetAll}
          />
          <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="max-w-3xl"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Client request to clear brief</p>
              <h1 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                Turn messy requests into a brief you can trust.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
                Extract exact quotes, surface vague wording, and leave unsettled items marked as &ldquo;To be confirmed&rdquo;.
              </p>
            </motion.div>
            <div id="request" ref={requestSectionRef} className="scroll-mt-24">
              <RequestInput
                value={request}
                onChange={(value) => save((current) => ({ ...current, request: value }))}
                onExtract={extract}
                onRetry={extract}
                onDismissError={() => setError(null)}
                loading={loading}
                error={error}
              />
            </div>
            <PrivacyBanner />
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="grid gap-3 sm:grid-cols-3"
            >
              {[
                { title: "Exact quotes", body: "Every confirmed requirement stays anchored to the client's wording." },
                { title: "Nothing invented", body: "Unsettled fields read \"To be confirmed\" until you resolve them." },
                { title: "Editable & local", body: "Refine requirements and questions; your draft saves automatically." },
              ].map((card) => (
                <div key={card.title} className="rounded-2xl border border-border/80 bg-card/50 p-5 backdrop-blur-sm">
                  <h3 className="text-sm font-semibold text-foreground">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{card.body}</p>
                </div>
              ))}
            </motion.div>
          </main>
          <ClosingTiles
            tiles={UNSPLASH_CLOSING_TILES}
            title="Let’s make your next brief crystal clear"
            ctaLabel="Start a brief"
            ctaSub="One call, a clear next step"
            href="#request"
            onCtaClick={() => requestSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            height="82svh"
            rows={8}
          />
          <Toast message={toastMessage ?? (justSaved ? "Draft saved" : null)} />
          </div>
        </div>
      </MotionConfig>
    );
  }

  const originalPane = brief && (
    <OriginalRequestPane
      request={brief.request}
      highlights={highlight}
      labelsById={labelsById}
      activeItemId={activeItemId}
      scrollToItemId={selectedItemId}
      onHighlight={setHoveredItemId}
      onSelect={(id) => {
        setSelectedItemId((cur) => (cur === id ? null : id));
        setMobileTab("extracted");
      }}
    />
  );

  const progressPanel = brief && (
    <div className="rounded-2xl border border-border/80 bg-card/70 p-5 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <ListChecks className="size-4 text-muted-foreground" aria-hidden="true" />
          Checklist progress
        </h3>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {doneCount} / {entries.length} complete
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Checklist completion"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
      >
        <motion.div
          className="h-full rounded-full bg-foreground"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={SPRING}
        />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Use the checklist below to track what is confirmed and what still needs a client answer.
      </p>
    </div>
  );

  const requirementsSection = brief && (
    <section aria-labelledby="requirements-heading" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border/80 bg-card/45 p-4 backdrop-blur-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Extracted brief</p>
          <h3 id="requirements-heading" className="mt-1 text-lg font-semibold tracking-tight">
            Requirements <span className="font-normal text-muted-foreground">({visibleItems.length})</span>
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Confirm exact quotes, flag vague wording, and keep missing details visible.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleAddRequirement} className="min-h-11 shrink-0 rounded-full sm:min-h-9">
          <Plus className="size-3.5" aria-hidden="true" />
          Add requirement
        </Button>
      </div>
      <motion.div variants={STAGGER} initial="hidden" animate="visible" className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {visibleItems.map((item) => (
            <ExtractedItemCard
              key={item.id}
              kind="item"
              id={item.id}
              text={item.text}
              status={item.status}
              priority={meta.itemPriority[item.id] ?? "medium"}
              done={isItemDone(item.id, brief, meta)}
              quote={item.quote}
              flags={item.flags}
              downgradeReason={meta.downgradeReasons[item.id]}
              category={item.category}
              active={activeItemId === item.id}
              canConfirm={Boolean(item.quote)}
              onHighlight={setHoveredItemId}
              onSelect={(id) => selectEntry("item", id)}
              onToggleDone={handleToggleDone}
              onEditText={handleEditText}
              onChangeStatus={handleChangeStatus}
              onChangePriority={handleChangePriority}
              onDelete={handleDelete}
              onRuleNote={notify}
            />
          ))}
        </AnimatePresence>
        {visibleItems.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-background/40 p-5 text-sm text-muted-foreground md:col-span-2 xl:col-span-3">
            No requirements match this filter.
          </p>
        )}
      </motion.div>
    </section>
  );

  const questionsSection = brief && (
    <section aria-labelledby="questions-heading" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border/80 bg-card/45 p-4 backdrop-blur-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <h3 id="questions-heading" className="text-lg font-semibold tracking-tight">
            Open Questions <span className="font-normal text-muted-foreground">({visibleQuestions.length})</span>
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Ask only what the request does not settle. Record each client reply below its question.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleAddQuestion} className="min-h-11 shrink-0 rounded-full sm:min-h-9">
          <Plus className="size-3.5" aria-hidden="true" />
          Add question
        </Button>
      </div>
      <motion.div variants={STAGGER} initial="hidden" animate="visible" className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {visibleQuestions.map((q) => (
            <ExtractedItemCard
              key={q.id}
              kind="question"
              id={q.id}
              text={q.text}
              priority={q.priority}
              done={meta.questionDone[q.id] ?? false}
              contextText={brief.items.find((i) => i.id === q.itemId)?.text}
              active={activeItemId === q.itemId}
              canConfirm={false}
              onHighlight={setHoveredItemId}
              onSelect={(id) => selectEntry("question", id)}
              onToggleDone={handleToggleDone}
              onEditText={handleEditText}
              onChangePriority={handleChangePriority}
              onDelete={handleDelete}
              onRuleNote={notify}
            >
              <QuestionReplyForm
                questionId={q.id}
                questionText={q.text}
                replyCount={replyCounts[q.id] ?? 0}
                onSave={handleSaveReply}
              />
            </ExtractedItemCard>
          ))}
        </AnimatePresence>
        {visibleQuestions.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-background/40 p-5 text-sm text-muted-foreground md:col-span-2 xl:col-span-3">
            No open questions match this filter.
          </p>
        )}
      </motion.div>
    </section>
  );

  const checklistSection = brief && (
    <section aria-labelledby="checklist-heading" className="@container rounded-2xl border border-border/80 bg-card/70 p-5 backdrop-blur-sm">
      <h3 id="checklist-heading" className="flex items-center gap-2 text-base font-semibold tracking-tight">
        <CheckCircle2 className="size-4 text-muted-foreground" aria-hidden="true" />
        Checklist
      </h3>
      <ul className="mt-3 grid gap-x-6 divide-y divide-border/70 @lg:grid-cols-2 @lg:divide-y-0">
        {entries.map((entry) => (
          <li key={`${entry.kind}-${entry.id}`} className="flex items-center gap-3 border-b border-border/70 py-2.5 last:border-b-0 md:last:border-b">
            <button
              type="button"
              role="checkbox"
              aria-checked={entry.done}
              aria-label={`${entry.done ? "Mark incomplete" : "Mark complete"}: ${entry.text}`}
              onClick={() => handleToggleDone(entry.kind, entry.id)}
              className={`grid size-11 shrink-0 place-items-center rounded-lg border transition-colors sm:size-6 sm:rounded ${
                entry.done ? "border-foreground bg-foreground text-background" : "border-border bg-background text-transparent hover:border-foreground/50"
              }`}
            >
              <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
                <motion.path
                  d="M3 8.5 L6.5 12 L13 4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={false}
                  animate={{ pathLength: entry.done ? 1 : 0, opacity: entry.done ? 1 : 0 }}
                  transition={SPRING}
                />
              </svg>
            </button>
            <span className={`min-w-0 flex-1 text-sm leading-snug ${entry.done ? "line-through opacity-55" : ""}`}>
              {entry.text}
            </span>
            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {entry.kind === "item" ? "Req" : "Q"}
            </span>
          </li>
        ))}
        {entries.length === 0 && <li className="py-2 text-sm text-muted-foreground">Nothing to check yet.</li>}
      </ul>
    </section>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute left-1/2 top-[-16rem] h-[38rem] w-[38rem] -translate-x-1/2 rounded-full bg-white/8 blur-3xl" />
          <div className="absolute right-[-8rem] top-[28rem] h-[24rem] w-[24rem] rounded-full bg-white/5 blur-3xl" />
          <div className="absolute left-[-8rem] top-[46rem] h-[20rem] w-[20rem] rounded-full bg-cyan-300/6 blur-3xl" />
        </div>
        <Snowfall count={140} className="fixed inset-0 z-20" />
        <div className="relative z-10 flex min-h-screen flex-col">
        <SiteHeader
          hasDraft
          justSaved={justSaved}
          copied={copied}
          onCopy={copy}
          onReset={resetAll}
        />

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div id="request" ref={requestSectionRef} className="scroll-mt-24 flex flex-col gap-5">
            <RequestInput
              value={request}
              onChange={(value) => save((current) => ({ ...current, request: value }))}
              onExtract={extract}
              onRetry={extract}
              onDismissError={() => setError(null)}
              loading={loading}
              error={error}
            />
            <PrivacyBanner />
          </div>

          <AnimatePresence mode="wait">
            {loading ? (
              <SkeletonLoader key="loading" />
            ) : (
              brief && (
                <motion.section
                  key="results"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={SPRING}
                  aria-label="Brief comparison"
                  className="flex flex-col gap-6"
                >
                  <div className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/35 p-4 backdrop-blur-sm sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="max-w-2xl">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                          02 · Comparison
                        </p>
                        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
                          <FileText className="size-5" aria-hidden="true" />
                          Extracted Brief
                          {EXTRACTOR_MODE === "mock" && (
                            <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 align-middle text-[11px] font-medium text-muted-foreground">
                              Demo extraction
                            </span>
                          )}
                          {brief.mode === "rules_only" && (
                            <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 align-middle text-[11px] font-medium text-amber-100">
                              Rules-only fallback
                            </span>
                          )}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          Review the original request beside the extracted requirements, questions, and checklist.
                        </p>
                      </div>
                      <CopyActions copied={copied} onCopy={copy} />
                    </div>

                    {brief.mode === "rules_only" && (
                      <div
                        role="status"
                        className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm leading-relaxed text-amber-100"
                      >
                        <strong className="font-semibold">Fallback mode (rules-only):</strong> AI extraction was
                        unavailable, timed out, or returned invalid output. Showing rule-based flags (vague terms,
                        negations, and conditions) with a blank checklist. Nothing has been marked Confirmed, and your
                        original request text has been kept.
                      </div>
                    )}

                    <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border/70 pt-4">
                      <div className="flex flex-col gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Filter requirements</span>
                        <div role="tablist" aria-label="Filter by status" className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-border bg-muted/60 p-1">
                        {FILTERS.map((filter) => {
                          const active = statusFilter === filter;
                          const count = filter === "all" ? brief.items.length : brief.items.filter((i) => i.status === filter).length;
                          return (
                            <button
                              key={filter}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setStatusFilter(filter)}
                              className={`relative inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors sm:min-h-8 ${
                                active ? "text-background" : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="status-filter-pill"
                                  transition={SPRING}
                                  className="absolute inset-0 rounded-full bg-foreground"
                                />
                              )}
                              <span className="relative z-10">
                                {filter === "all" ? "All" : STATUS_LABEL[filter]}
                              </span>
                              <span className="relative z-10 font-mono tabular-nums opacity-75">{count}</span>
                            </button>
                          );
                        })}
                        </div>
                      </div>


                    </div>
                  </div>

                  <div className="hidden gap-6 lg:grid lg:grid-cols-12 lg:items-start">
                    <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
                      {originalPane}
                      {progressPanel}
                    </div>
                    <div className="min-w-0 lg:col-span-7">{checklistSection}</div>
                  </div>

                  <div className="flex flex-col gap-5 lg:hidden">
                    <div role="tablist" aria-label="Comparison view" className="inline-flex w-fit items-center rounded-full border border-border bg-muted/60 p-1">
                      {(["original", "extracted"] as const).map((tab) => {
                        const active = mobileTab === tab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setMobileTab(tab)}
                            className={`relative inline-flex min-h-11 min-w-[104px] items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors ${
                              active ? "text-background" : "text-muted-foreground"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="mobile-pane-pill"
                                transition={SPRING}
                                className="absolute inset-0 rounded-full bg-foreground"
                              />
                            )}
                            <span className="relative z-10">{tab === "original" ? "Original" : "Progress"}</span>
                          </button>
                        );
                      })}
                    </div>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={mobileTab}
                        initial={{ opacity: 0, x: mobileTab === "original" ? -12 : 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: mobileTab === "original" ? 12 : -12 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                      >
                        {mobileTab === "original" ? originalPane : progressPanel}
                      </motion.div>
                    </AnimatePresence>
                    {checklistSection}
                  </div>

                  <div className="min-w-0">{requirementsSection}</div>

                  <div className="min-w-0">{questionsSection}</div>

                  <ConflictsPanel brief={brief} onResolveConflict={handleResolveConflict} />
                  <ReplyHistoryPanel brief={brief} />
                </motion.section>
              )
            )}
          </AnimatePresence>
        </main>

        <ClosingTiles
          tiles={UNSPLASH_CLOSING_TILES}
          title="Let’s make your next brief crystal clear"
          ctaLabel="Start a brief"
          ctaSub="One call, a clear next step"
          href="#request"
          onCtaClick={() => requestSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          height="82svh"
          rows={8}
        />
        <Toast message={toastMessage ?? (justSaved ? "Draft saved" : null)} />
        </div>
      </div>
    </MotionConfig>
  );
}

function SiteHeader({
  hasDraft,
  justSaved,
  copied,
  onCopy,
  onReset,
}: {
  hasDraft: boolean;
  justSaved: boolean;
  copied: "brief" | "questions" | null;
  onCopy: (kind: "brief" | "questions") => void;
  onReset: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <Image
            src="/briefready-logo.png"
            alt="BriefReady logo"
            width={40}
            height={40}
            priority
            className="size-10 shrink-0 rounded-[22%] object-contain"
          />
          <div>
            <p className="text-sm font-semibold leading-tight tracking-tight">BriefReady</p>
            <p className="text-[11px] text-muted-foreground">Request Brief Extractor</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <motion.span
              key={justSaved ? "saved" : "idle"}
              initial={{ scale: justSaved ? 0.7 : 1 }}
              animate={{ scale: 1 }}
              transition={SPRING}
              className={`size-1.5 rounded-full ${hasDraft ? "bg-emerald-400" : "bg-muted-foreground/40"}`}
            />
            {hasDraft ? "Draft auto-saved" : "No draft yet"}
          </span>
          <CopyActions copied={copied} onCopy={onCopy} disabled={!hasDraft} />
          <Button type="button" variant="ghost" size="sm" onClick={onReset} className="min-h-11 gap-2 rounded-full px-3 sm:min-h-9">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset / New Draft
          </Button>
        </div>
      </div>
    </header>
  );
}
