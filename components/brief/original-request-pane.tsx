"use client";

import { Fragment, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Quote, Sparkles } from "lucide-react";

import type { HighlightedSpan } from "@/components/brief/types";
import { VAGUE_RE } from "@/components/brief/utils";

type OriginalRequestPaneProps = {
  request: string;
  highlights: HighlightedSpan[];
  labelsById: Record<string, string>;
  activeItemId: string | null;
  /** Only explicit clicks/keys scroll the pane; hover must never nudge page scroll. */
  scrollToItemId?: string | null;
  onHighlight: (itemId: string | null) => void;
  onSelect: (itemId: string) => void;
};

export function OriginalRequestPane({
  request,
  highlights,
  labelsById,
  activeItemId,
  scrollToItemId = null,
  onHighlight,
  onSelect,
}: OriginalRequestPaneProps) {
  const refs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!scrollToItemId) return;
    const match = Object.entries(refs.current).find(([key]) => key.startsWith(`${scrollToItemId}:`));
    match?.[1]?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [scrollToItemId]);

  const quoteCount = highlights.filter((s) => s.kind === "quote").length;
  // Count from the text itself: a vague word inside a source quote must still count
  const vagueCount = request.match(VAGUE_RE)?.length ?? 0;

  return (
    <section aria-labelledby="original-request-heading" className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Source</p>
          <h3 id="original-request-heading" className="mt-1 flex items-center gap-2 text-base font-semibold tracking-tight">
            <Quote className="size-4 text-muted-foreground" aria-hidden="true" />
            Original request
          </h3>
        </div>
        <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          Unedited
        </span>
      </div>

      <div
        className="mt-4 whitespace-pre-wrap break-words rounded-xl border border-border/80 bg-background/70 p-4 text-[15px] leading-8 text-foreground"
        aria-label="Original client request with interactive source quotes and vague words"
      >
        {highlights.length === 0 ? (
          <span>{request}</span>
        ) : (
          highlights.map((span, i) => {
            // Plain text between the previous highlight and this one
            const gap = request.slice(i === 0 ? 0 : highlights[i - 1].end, span.start);
            const key = `${span.itemId ?? "vague"}:${span.start}`;
            if (span.kind === "vague") {
              return (
                <Fragment key={key}>
                  {gap}
                <mark
                  className="brief-vague"
                  title="Vague word — needs clarification"
                  aria-label={`Vague word: ${span.text}`}
                >
                  {span.text}
                </mark>
                </Fragment>
              );
            }
            const active = span.itemId !== undefined && activeItemId === span.itemId;
            return (
              <Fragment key={key}>
                {gap}
              <motion.mark
                ref={(el) => {
                  refs.current[key] = el;
                }}
                role="button"
                tabIndex={0}
                aria-label={`Source quote: ${span.text}${span.itemId && labelsById[span.itemId] ? ` — ${labelsById[span.itemId]}` : ""}`}
                title={span.itemId && labelsById[span.itemId] ? labelsById[span.itemId] : "Source quote"}
                onClick={() => span.itemId && onSelect(span.itemId)}
                onKeyDown={(e) => {
                  if (span.itemId && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onSelect(span.itemId);
                  }
                }}
                onMouseEnter={() => span.itemId && onHighlight(span.itemId)}
                onMouseLeave={() => onHighlight(null)}
                onFocus={() => span.itemId && onHighlight(span.itemId)}
                onBlur={() => onHighlight(null)}
                animate={
                  active
                    ? {
                        scale: [1, 1.05, 1],
                        backgroundColor: ["#dbeafe", "#93c5fd", "#dbeafe"],
                      }
                    : { scale: 1, backgroundColor: "#e8f0fe" }
                }
                transition={{ duration: 0.42, ease: "easeOut" }}
                className="brief-quote cursor-pointer"
                data-highlight-index={i}
              >
                {span.text}
              </motion.mark>
              </Fragment>
            );
          })
        )}
        {highlights.length > 0 && request.slice(highlights[highlights.length - 1].end)}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="brief-quote px-1.5 py-0.5">Source quote</span>
          <span className="font-mono tabular-nums">{quoteCount}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="brief-vague px-1.5 py-0.5">Vague word</span>
          <span className="font-mono tabular-nums">{vagueCount}</span>
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Sparkles className="size-3" aria-hidden="true" />
        Hover or click a card to pulse its exact source wording.
      </p>
    </section>
  );
}