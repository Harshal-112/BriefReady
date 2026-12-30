"use client";

import { motion } from "framer-motion";
import { ShieldAlert } from "lucide-react";

export function PrivacyBanner() {
  return (
    <motion.div
      role="note"
      id="privacy-notice"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-amber-100"
    >
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden="true" />
      <p className="text-sm leading-relaxed text-amber-50/90">
        <strong className="font-semibold text-amber-100">Privacy notice:</strong> Submitting sends this text to
        Google&apos;s API for processing. On the free tier, Google may use submitted text to improve its services—avoid
        pasting confidential or personal data.
      </p>
    </motion.div>
  );
}
