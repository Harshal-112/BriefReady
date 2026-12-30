"use client";

import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RESOLUTION_LABEL } from "@/components/brief/utils";
import type { Brief, Conflict } from "@/lib/schema";

type ConflictsPanelProps = {
  brief: Brief;
  onResolveConflict: (conflictId: string, resolution: Conflict["resolution"]) => void;
};

const RESOLUTIONS: NonNullable<Conflict["resolution"]>[] = [
  "keep_first",
  "keep_second",
  "keep_both",
  "later",
];

export function ConflictsPanel({ brief, onResolveConflict }: ConflictsPanelProps) {
  if (brief.conflicts.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 350, damping: 30 }}
    >
      <Card className="border-amber-400/25 bg-amber-400/[0.06]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-100">
            <AlertTriangle className="size-4 text-amber-300" aria-hidden="true" />
            <span>Conflicts to resolve</span>
            <span className="text-xs font-normal text-muted-foreground">{brief.conflicts.length}</span>
          </CardTitle>
          <CardDescription className="text-amber-50/70">Only you can resolve these. An unsure client reply changes nothing.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {brief.conflicts.map((conflict, index) => {
            const item = brief.items.find((it) => it.id === conflict.itemId);
            return (
              <div key={conflict.id} className="rounded-lg border border-amber-400/20 bg-background/40 p-3.5">
                <p className="text-xs text-muted-foreground">
                  Conflict {index + 1}
                  {item ? ` · ${item.text}` : ""}
                </p>
                <div className="mt-2 flex flex-col gap-1 text-sm text-foreground/90">
                  <p>
                    <span className="font-medium">A:</span> <mark className="brief-quote">&ldquo;{conflict.firstQuote}&rdquo;</mark>
                  </p>
                  <p>
                    <span className="font-medium">B:</span> <mark className="brief-quote">&ldquo;{conflict.secondQuote}&rdquo;</mark>
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {conflict.resolution ? (
                    <Badge variant="confirmed">Your call: {RESOLUTION_LABEL[conflict.resolution]}</Badge>
                  ) : (
                    <Badge variant="unclear">Unresolved</Badge>
                  )}
                  {RESOLUTIONS.map((resolution) => (
                    <button
                      key={resolution}
                      type="button"
                      onClick={() => onResolveConflict(conflict.id, resolution)}
                      aria-pressed={conflict.resolution === resolution}
                      className={`min-h-11 rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-8 ${
                        conflict.resolution === resolution
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-background/60 text-foreground hover:bg-accent"
                      }`}
                    >
                      {RESOLUTION_LABEL[resolution]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
}
