"use client";

import { useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, Link2, Pencil, Trash2, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Flag, Item } from "@/lib/schema";
import type { PriorityValue } from "@/components/brief/types";
import { PRIORITY_LABEL, STATUS_LABEL } from "@/components/brief/utils";

type ExtractedItemCardProps = {
  kind: "item" | "question";
  id: string;
  text: string;
  status?: Item["status"];
  priority: PriorityValue;
  done: boolean;
  quote?: string | null;
  flags?: Flag[];
  downgradeReason?: string;
  category?: Item["category"];
  contextText?: string;
  active: boolean;
  canConfirm: boolean;
  onHighlight: (id: string | null) => void;
  onSelect: (id: string) => void;
  onToggleDone: (kind: "item" | "question", id: string) => void;
  onEditText: (kind: "item" | "question", id: string, text: string) => void;
  onChangeStatus?: (id: string, status: Item["status"]) => void;
  onChangePriority: (kind: "item" | "question", id: string, priority: PriorityValue) => void;
  onDelete: (kind: "item" | "question", id: string) => void;
  onRuleNote: (message: string) => void;
  children?: ReactNode;
};

const SPRING = { type: "spring" as const, stiffness: 350, damping: 30 };

export const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: SPRING },
  exit: { opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.16, ease: "easeOut" as const } },
};

const statusVariant = (status: Item["status"]) =>
  status === "confirmed" ? "confirmed" : status === "unclear" ? "unclear" : "missing";

const priorityVariant = (priority: PriorityValue) =>
  priority === "high" ? "missing" : priority === "medium" ? "unclear" : "secondary";

function AnimatedCheckbox({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={onClick}
      whileTap={{ scale: 0.92 }}
      transition={SPRING}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-lg border transition-colors sm:size-7 sm:rounded-md",
        done ? "border-foreground bg-foreground text-background" : "border-border bg-background text-transparent hover:border-foreground/50",
      )}
    >
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <motion.path
          d="M3 8.5 L6.5 12 L13 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={SPRING}
        />
      </svg>
    </motion.button>
  );
}

export function ExtractedItemCard({
  kind,
  id,
  text,
  status,
  priority,
  done,
  quote,
  flags = [],
  downgradeReason,
  category,
  contextText,
  active,
  canConfirm,
  onHighlight,
  onSelect,
  onToggleDone,
  onEditText,
  onChangeStatus,
  onChangePriority,
  onDelete,
  onRuleNote,
  children,
}: ExtractedItemCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = () => {
    setDraft(text);
    setEditing(true);
  };

  const saveEdit = () => {
    const trimmed = draft.trim();
    if (trimmed) onEditText(kind, id, trimmed);
    setEditing(false);
  };

  const handleStatusChange = (next: Item["status"]) => {
    if (next === "confirmed" && !canConfirm) {
      onRuleNote("A Confirmed item needs an exact quote from the request — kept as Unclear.");
      return;
    }
    onChangeStatus?.(id, next);
  };

  return (
    <motion.article
      layout
      variants={cardVariants}
      onMouseEnter={() => onHighlight(id)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(id)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onHighlight(null);
      }}
      onClick={() => onSelect(id)}
      className={cn(
        "rounded-xl border bg-card p-3.5 transition-colors sm:p-4",
        active ? "border-foreground/45 shadow-[0_0_0_3px_rgba(22,22,26,0.06)]" : "border-border hover:border-foreground/25",
        done && "bg-muted/40",
      )}
    >
      <div className="flex items-start gap-2.5">
        <AnimatedCheckbox
          done={done}
          label={`${done ? "Mark incomplete" : "Mark complete"}: ${text}`}
          onClick={() => onToggleDone(kind, id)}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {status && <Badge variant={statusVariant(status)}>{STATUS_LABEL[status]}</Badge>}
            <Badge variant={priorityVariant(priority)} className="font-medium">
              {PRIORITY_LABEL[priority]}
            </Badge>
            {category && (
              <Badge variant="outline" className="font-mono text-[10px] uppercase tracking-wide">
                {category.replace(/_/g, " ")}
              </Badge>
            )}
            {flags.map((flag) => (
              <Badge key={flag} variant="unclear" className="font-mono text-[10px]">
                Needs review: {flag}
              </Badge>
            ))}
          </div>

          {editing ? (
            <div className="flex flex-col gap-2 pt-0.5">
              <label htmlFor={`edit-${kind}-${id}`} className="sr-only">
                Edit {kind} text
              </label>
              <Input
                ref={inputRef}
                id={`edit-${kind}-${id}`}
                value={draft}
                autoFocus
                onChange={(e) => setDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    saveEdit();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setEditing(false);
                  }
                }}
                className="min-h-11"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={(e) => { e.stopPropagation(); saveEdit(); }} className="min-h-11 sm:min-h-8">
                  <Check className="size-3.5" aria-hidden="true" />
                  Save
                </Button>
                <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setEditing(false); }} className="min-h-11 sm:min-h-8">
                  <X className="size-3.5" aria-hidden="true" />
                  Cancel
                </Button>
                <span className="text-[11px] text-muted-foreground">Enter saves · Esc cancels</span>
              </div>
            </div>
          ) : (
            <p
              className={cn(
                "text-sm leading-snug text-foreground transition-opacity",
                done && "line-through decoration-foreground/40 opacity-60",
              )}
            >
              {text}
            </p>
          )}

          {kind === "item" && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {quote ? (
                <>
                  <Link2 className="mr-1 inline size-3 align-[-2px]" aria-hidden="true" />
                  <mark className="brief-quote">&ldquo;{quote}&rdquo;</mark>
                </>
              ) : (
                "No exact quote in the request · To be confirmed"
              )}
            </p>
          )}
          {kind === "item" && downgradeReason && (
            <p className="text-xs leading-relaxed text-amber-200/90">
              {downgradeReason}
            </p>
          )}
          {kind === "question" && contextText && (
            <p className="text-xs text-muted-foreground">Re: {contextText}</p>
          )}
        </div>

        {!editing && (
          <div className="flex flex-col items-end gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={startEdit}
              aria-label={`Edit ${kind === "item" ? "requirement" : "question"}: ${text}`}
              title="Edit text"
              className="grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:size-8"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(kind, id)}
              aria-label={`Delete ${kind === "item" ? "requirement" : "question"}: ${text}`}
              title="Delete"
              className="grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-300 sm:size-8"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div
        className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        {status && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            Status
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value as Item["status"])}
              aria-label={`Status for ${text}`}
              className="min-h-11 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground sm:min-h-8"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>
          </label>
        )}
        <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          Priority
          <select
            value={priority}
            onChange={(e) => onChangePriority(kind, id, e.target.value as PriorityValue)}
            aria-label={`Priority for ${text}`}
            className="min-h-11 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground sm:min-h-8"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>

      {children}
    </motion.article>
  );
}
