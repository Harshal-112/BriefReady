"use client";

import { History, MessageSquare } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL } from "@/components/brief/utils";
import type { Brief, Item } from "@/lib/schema";

type ReplyHistoryPanelProps = {
  brief: Brief;
};

const statusVariant = (status: Item["status"]) =>
  status === "confirmed" ? "confirmed" : status === "unclear" ? "unclear" : "missing";

function formatTimestamp(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso)) {
    return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
  }
  return iso;
}

export function ReplyHistoryPanel({ brief }: ReplyHistoryPanelProps) {
  const replies = brief.replies ?? [];

  return (
    <section
      aria-labelledby="reply-history-heading"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border/80 bg-card/45 p-4 backdrop-blur-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-4">
        <div className="min-w-0">
          <h3 id="reply-history-heading" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <History className="size-4 text-muted-foreground" aria-hidden="true" />
            Reply history <span className="font-normal text-muted-foreground">({replies.length})</span>
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Every client answer recorded against a question, with before → after item changes.
          </p>
        </div>
      </div>

      {replies.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-background/40 p-5 text-sm text-muted-foreground">
          <MessageSquare className="size-4 shrink-0" aria-hidden="true" />
          No client replies saved yet. Answer an open question above to start the history.
        </p>
      ) : (
        <ol className="grid list-none items-start gap-3 md:grid-cols-2">
          {replies.map((reply, index) => {
            const question = brief.questions.find((q) => q.id === reply.questionId);
            const questionText = question
              ? question.text
              : `Question ${reply.questionId} (no longer in this brief)`;

            return (
              <li
                key={`${reply.id}-${index}`}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">Reply {index + 1}</span>
                    {reply.unsure ? (
                      <Badge variant="unclear">Client is unsure</Badge>
                    ) : (
                      <Badge variant="confirmed">Item updated</Badge>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatTimestamp(reply.createdAt)}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Original question</p>
                  <p className="mt-0.5 text-sm font-medium leading-snug text-foreground">{questionText}</p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Client&apos;s answer</p>
                  <p className="mt-1 break-words rounded-lg bg-muted/50 px-3 py-2 text-sm leading-relaxed text-foreground">
                    {reply.answer}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Affected item</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {reply.before.id}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {reply.before.category.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                {reply.unsure ? (
                  <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5">
                    <p className="text-xs font-medium text-muted-foreground">Item modification</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">No change</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Status stays {STATUS_LABEL[reply.before.status]} and text is unchanged.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 rounded-lg border border-border/70 bg-muted/30 p-3">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Status change (before → after)</p>
                      <div className="mt-1.5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-stretch">
                        <div className="flex flex-col gap-1.5 rounded-md border border-border/70 bg-background/60 p-2.5">
                          <span className="text-[11px] font-medium text-muted-foreground">Previous status</span>
                          <div>
                            <Badge variant={statusVariant(reply.before.status)}>
                              {STATUS_LABEL[reply.before.status]}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center justify-center text-sm font-semibold text-muted-foreground">
                          <span aria-hidden="true">→</span>
                        </div>
                        <div className="flex flex-col gap-1.5 rounded-md border border-border/70 bg-background/60 p-2.5">
                          <span className="text-[11px] font-medium text-muted-foreground">Updated status</span>
                          <div>
                            <Badge variant={statusVariant(reply.after.status)}>
                              {STATUS_LABEL[reply.after.status]}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Text change (before → after)</p>
                      <div className="mt-1.5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-stretch">
                        <div className="min-w-0 rounded-md border border-border/70 bg-background/60 p-2.5">
                          <p className="text-[11px] font-medium text-muted-foreground">Previous text</p>
                          <p className="mt-1 break-words text-xs leading-relaxed text-foreground">
                            {reply.before.text}
                          </p>
                        </div>
                        <div className="flex items-center justify-center text-sm font-semibold text-muted-foreground">
                          <span aria-hidden="true">→</span>
                        </div>
                        <div className="min-w-0 rounded-md border border-border/70 bg-background/60 p-2.5">
                          <p className="text-[11px] font-medium text-muted-foreground">Updated text</p>
                          <p className="mt-1 break-words text-xs leading-relaxed text-foreground">
                            {reply.after.text}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
