"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

type CopyActionsProps = {
  copied: "brief" | "questions" | null;
  onCopy: (kind: "brief" | "questions") => void;
  disabled?: boolean;
};

const SPRING = { type: "spring" as const, stiffness: 350, damping: 30 };

function CopyIcon({ active }: { active: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {active ? (
        <motion.span
          key="check"
          initial={{ scale: 0.5, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0.5, rotate: 25, opacity: 0 }}
          transition={SPRING}
          className="inline-flex"
        >
          <Check className="size-4 text-emerald-700" aria-hidden="true" />
        </motion.span>
      ) : (
        <motion.span
          key="copy"
          initial={{ scale: 0.5, rotate: 25, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0.5, rotate: -25, opacity: 0 }}
          transition={SPRING}
          className="inline-flex"
        >
          <Copy className="size-4" aria-hidden="true" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function CopyActions({ copied, onCopy, disabled = false }: CopyActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onCopy("brief")}
        className="min-h-11 gap-2 rounded-full px-4 sm:min-h-9"
      >
        <CopyIcon active={copied === "brief"} />
        {copied === "brief" ? "Copied!" : "Copy Brief"}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onCopy("questions")}
        className="min-h-11 gap-2 rounded-full px-4 sm:min-h-9"
      >
        <CopyIcon active={copied === "questions"} />
        {copied === "questions" ? "Copied!" : "Copy Questions"}
      </Button>
    </div>
  );
}
