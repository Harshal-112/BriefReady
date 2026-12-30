"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { AlertCircle, Loader2, RotateCw, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SAMPLE_REQUESTS } from "@/components/brief/utils";

type RequestInputProps = {
  value: string;
  onChange: (value: string) => void;
  onExtract: () => void;
  onRetry: () => void;
  onDismissError: () => void;
  loading: boolean;
  error: string | null;
};

const MIN_LENGTH = 10;
const MAX_LENGTH = 5000;
const SPRING = { type: "spring" as const, stiffness: 350, damping: 30 };

export function RequestInput({
  value,
  onChange,
  onExtract,
  onRetry,
  onDismissError,
  loading,
  error,
}: RequestInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pulse = useAnimationControls();

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(168, el.scrollHeight)}px`;
  }, [value]);

  const applySample = (text: string) => {
    onChange(text);
    void pulse.start({
      boxShadow: [
        "0 0 0 0 rgba(22,22,26,0)",
        "0 0 0 4px rgba(22,22,26,0.09)",
        "0 0 0 0 rgba(22,22,26,0)",
      ],
      transition: { duration: 0.45, ease: "easeOut" },
    });
  };

  return (
    <section aria-labelledby="request-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">01 · Input</p>
          <h2 id="request-heading" className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Paste the client request
          </h2>
        </div>
        <span className="text-xs text-muted-foreground">Ctrl/⌘ + Enter to extract</span>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(17,17,20,0.04)] sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-muted-foreground">Sample requests</span>
          {SAMPLE_REQUESTS.map((sample) => (
            <motion.button
              key={sample.id}
              type="button"
              disabled={loading}
              onClick={() => applySample(sample.text)}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-accent disabled:opacity-50 sm:min-h-9"
            >
              {sample.label}
            </motion.button>
          ))}
        </div>

        <motion.div animate={pulse} className="mt-4 overflow-hidden rounded-xl border border-input bg-background focus-within:border-foreground/50 focus-within:ring-2 focus-within:ring-ring/15">
          <label htmlFor="request-text" className="sr-only">
            Raw client or project request
          </label>
          <textarea
            ref={textareaRef}
            id="request-text"
            value={value}
            maxLength={MAX_LENGTH}
            disabled={loading}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !loading) {
                e.preventDefault();
                onExtract();
              }
            }}
            placeholder="Paste the raw client email, message, or project brief here…"
            aria-describedby="request-counter privacy-notice"
            className="block w-full resize-none bg-transparent px-4 py-3.5 text-[15px] leading-7 text-foreground placeholder:text-muted-foreground/70 focus:outline-none disabled:opacity-60"
          />
          <div className="flex items-center justify-between border-t border-border/70 px-4 py-2 text-xs text-muted-foreground">
            <span>{value.trim().length < MIN_LENGTH ? `At least ${MIN_LENGTH} characters needed` : "Ready to extract"}</span>
            <span id="request-counter" className="font-mono tabular-nums">
              {value.length} / {MAX_LENGTH}
            </span>
          </div>
        </motion.div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Exact quotes stay linked to the original text. Nothing is invented.
          </p>
          <motion.div whileHover={loading ? undefined : { y: -1 }} whileTap={loading ? undefined : { scale: 0.98 }} transition={SPRING}>
            <Button
              type="button"
              onClick={onExtract}
              disabled={loading}
              className="min-h-11 w-full gap-2 rounded-full px-6 text-sm font-semibold sm:w-auto"
            >
              {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
              {loading ? "Extracting brief…" : "Extract Brief"}
            </Button>
          </motion.div>
        </div>

        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                <span className="flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0 text-rose-300" aria-hidden="true" />
                  {error}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onRetry}
                    disabled={loading}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-rose-100 underline-offset-2 hover:bg-rose-500/15 hover:underline disabled:opacity-50 sm:min-h-9"
                  >
                    <RotateCw className="size-3.5" aria-hidden="true" />
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={onDismissError}
                    aria-label="Dismiss error"
                    className="inline-grid min-h-11 min-w-11 place-items-center rounded-lg text-rose-100 hover:bg-rose-500/15 sm:min-h-9 sm:min-w-9"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
