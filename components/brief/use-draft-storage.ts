"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  clearStoredDraft,
  getDraftSnapshot,
  getServerDraftSnapshot,
  parseDraft,
  saveDraft,
  subscribeDraft,
  subscribeDraftSaved,
} from "@/components/brief/draft-store";
import type { DraftState } from "@/components/brief/types";

/** Persists raw input, brief, edits, status/priority changes and checklist state. */
export function useDraftStorage() {
  const raw = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getServerDraftSnapshot);
  const draft = useMemo(() => parseDraft(raw), [raw]);
  const [justSaved, setJustSaved] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return subscribeDraftSaved(() => {
      setJustSaved(true);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setJustSaved(false), 2200);
    });
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const save = useCallback((updater: (current: DraftState) => DraftState) => {
    const current = parseDraft(getDraftSnapshot());
    saveDraft(updater(current));
  }, []);

  const reset = useCallback(() => {
    clearStoredDraft();
    setJustSaved(false);
  }, []);

  return { draft, save, reset, hasDraft: raw !== null, justSaved };
}
