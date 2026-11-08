import { useCallback, useEffect, useState } from 'react';
import type { ReviewNote } from '../../domain/review';

// Content notes are about scripts and recordings, never about families, so they
// stay in this browser. Founders copy them into WhatsApp or a fix request.
const KEY = 'playgrow-review-notes';

function load(): ReviewNote[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ReviewNote[]) : [];
  } catch {
    return [];
  }
}

function save(notes: ReviewNote[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}

export function useReviewNotes() {
  const [notes, setNotes] = useState<ReviewNote[]>(load);
  /** False when the browser refuses to keep them (a private window, say). */
  const [kept, setKept] = useState(true);

  useEffect(() => setKept(save(notes)), [notes]);
  const update = useCallback((change: (all: ReviewNote[]) => ReviewNote[]) => setNotes(change), []);

  return {
    notes,
    kept,
    add: (note: Omit<ReviewNote, 'id' | 'createdAt' | 'done'>) =>
      update((all) => [
        { ...note, id: crypto.randomUUID(), createdAt: new Date().toISOString(), done: false },
        ...all,
      ]),
    toggleDone: (id: string) => update((all) => all.map((n) => (n.id === id ? { ...n, done: !n.done } : n))),
    remove: (id: string) => update((all) => all.filter((n) => n.id !== id)),
    clearDone: () => update((all) => all.filter((n) => !n.done)),
  };
}

export type ReviewNotes = ReturnType<typeof useReviewNotes>;

/** Copies text, and says whether it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
