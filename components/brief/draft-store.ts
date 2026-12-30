"use client";

import { DRAFT_KEY } from "@/components/brief/utils";
import { EMPTY_META, type DraftState } from "@/components/brief/types";

const listeners = new Set<() => void>();
const savedListeners = new Set<() => void>();
let cached: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function parseDraft(raw: string | null): DraftState {
  if (!raw) return { version: 1, request: "", brief: null, meta: EMPTY_META, savedAt: "" };
  try {
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    return {
      version: 1,
      request: typeof parsed.request === "string" ? parsed.request : "",
      brief: parsed.brief?.items
        ? {
            ...parsed.brief,
            // Older drafts predate replies/conflicts/checklist; keep them loadable without losing edits.
            replies: Array.isArray(parsed.brief.replies) ? parsed.brief.replies : [],
            conflicts: Array.isArray(parsed.brief.conflicts) ? parsed.brief.conflicts : [],
            checklist: Array.isArray(parsed.brief.checklist) ? parsed.brief.checklist : [],
          }
        : null,
      meta: {
        itemPriority: parsed.meta?.itemPriority ?? {},
        itemDone: parsed.meta?.itemDone ?? {},
        questionDone: parsed.meta?.questionDone ?? {},
        downgradeReasons:
          parsed.meta?.downgradeReasons && typeof parsed.meta.downgradeReasons === "object"
            ? parsed.meta.downgradeReasons
            : {},
      },
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
    };
  } catch {
    return { version: 1, request: "", brief: null, meta: EMPTY_META, savedAt: "" };
  }
}

const read = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
};

const flush = () => {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (cached !== null) {
    try {
      localStorage.setItem(DRAFT_KEY, cached);
      savedListeners.forEach((listener) => listener());
    } catch {
      // Storage unavailable (private mode / quota); keep the in-memory draft.
    }
  }
};

export function subscribeDraft(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === DRAFT_KEY || e.key === null) {
      cached = read();
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("pagehide", flush);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pagehide", flush);
  };
}

export function subscribeDraftSaved(onSaved: () => void) {
  savedListeners.add(onSaved);
  return () => {
    savedListeners.delete(onSaved);
  };
}

export function getDraftSnapshot(): string | null {
  if (cached === null) cached = read();
  return cached;
}

export function getServerDraftSnapshot(): null {
  return null;
}

export function saveDraft(draft: DraftState): void {
  cached = JSON.stringify({ ...draft, savedAt: new Date().toISOString() });
  listeners.forEach((listener) => listener());
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 300);
}

export function clearStoredDraft(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  cached = null;
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage errors.
  }
  listeners.forEach((listener) => listener());
}
