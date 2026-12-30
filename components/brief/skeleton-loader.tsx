"use client";

import { motion } from "framer-motion";

function ShimmerBar({ className = "" }: { className?: string }) {
  return <div className={`shimmer rounded-md bg-muted ${className}`} />;
}

export function SkeletonLoader() {
  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label="Extracting brief"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-5"
    >
      <p className="text-sm text-muted-foreground">Reading exact quotes and checking for vague terms…</p>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-border bg-card p-5 lg:col-span-5">
          <ShimmerBar className="h-5 w-36" />
          <div className="mt-5 flex flex-col gap-3">
            {["w-full", "w-11/12", "w-full", "w-4/5", "w-full"].map((w, i) => (
              <ShimmerBar key={i} className={`h-4 ${w}`} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4 lg:col-span-7">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-border bg-card p-5"
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div className="flex items-center gap-2">
                <ShimmerBar className="h-5 w-20 rounded-full" />
                <ShimmerBar className="h-5 w-16 rounded-full" />
              </div>
              <ShimmerBar className="mt-4 h-4 w-4/5" />
              <ShimmerBar className="mt-2.5 h-3 w-3/5" />
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
