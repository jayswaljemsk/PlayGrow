import { useEffect, useRef } from 'react';

// The phone's back button closes a full-screen view (step-by-step, Phone-Down)
// instead of leaving the page under it. Each open view adds one history entry;
// back removes it and closes the view. Closing it any other way removes the
// entry again, so the next back press behaves normally.

type Entry = { id: number; close: () => void };

const open: Entry[] = [];
let nextId = 1;
let ignorePops = 0;
let settled: Promise<void> = Promise.resolve();
let finishBack: (() => void) | null = null;
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) {
      // Our own clean-up after a view closed in the app.
      ignorePops -= 1;
      finishBack?.();
      finishBack = null;
      return;
    }
    open.pop()?.close();
  });
}

const current = () => (window.history.state as { pgOverlay?: number } | null)?.pgOverlay;

/** True while a full-screen view is open or tidying up its history entry: back is its business. */
export const overlayHandlesBack = () => open.length > 0 || ignorePops > 0;

export function useBackToClose(onClose: () => void) {
  const latest = useRef(onClose);
  latest.current = onClose;

  useEffect(() => {
    listen();
    const entry: Entry = { id: nextId++, close: () => latest.current() };
    let cancelled = false;
    // Wait for any clean-up still on its way, or it would remove this new entry.
    void settled.then(() => {
      if (cancelled) return;
      window.history.pushState({ ...window.history.state, pgOverlay: entry.id }, '');
      open.push(entry);
    });
    return () => {
      cancelled = true;
      const at = open.indexOf(entry);
      if (at < 0) return; // Closed by the back button: its entry has already gone.
      open.splice(at, 1);
      if (current() === entry.id) {
        ignorePops += 1;
        settled = new Promise((done) => {
          finishBack = done;
        });
        window.history.back();
      }
    };
  }, []);
}
