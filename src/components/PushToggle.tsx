import { Bell, BellOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFamily } from '../app/family';
import type { PushPurpose } from '../data/types';
import { type PushState, pushState, turnOffPush, turnOnPush } from '../lib/push';
import { Button, Notice } from './ui';

const WORDS: Record<PushPurpose, { title: string; about: string }> = {
  parent: {
    title: 'Phone notification',
    about:
      'One gentle reminder a day at your game time, only on days you haven’t played yet. Never after 8:30 pm.',
  },
  founder: {
    title: 'Founder alerts on this phone',
    about: 'New families as they join, quiet families at 10 am, and a summary of the day at 9 pm.',
  },
};

/** Turns notifications on or off for this device. The browser asks permission only after the tap. */
export function PushToggle({ purpose }: { purpose: PushPurpose }) {
  const { store } = useFamily();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const words = WORDS[purpose];

  useEffect(() => {
    let live = true;
    pushState(store, purpose)
      .then((s) => live && setState(s))
      .catch(() => live && setState('unsupported'));
    return () => {
      live = false;
    };
  }, [store, purpose]);

  async function change(on: boolean) {
    setError(null);
    setBusy(true);
    try {
      setState(on ? await turnOnPush(store, purpose) : await turnOffPush(store, purpose));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t change notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (state === null) return null;
  return (
    <div className="space-y-3 rounded-2xl bg-paper-2/70 p-3">
      <div>
        <p className="text-sm font-semibold">{words.title}</p>
        <p className="mt-0.5 text-sm text-ink-3">{words.about}</p>
      </div>
      {state === 'needs-install' ? (
        <Notice>
          On iPhone and iPad, notifications work once PlayGrow is on your Home Screen. Tap Share, then “Add to
          Home Screen”, and open PlayGrow from there.
        </Notice>
      ) : state === 'unsupported' ? (
        <Notice>This browser can’t show notifications. Chrome on Android works best.</Notice>
      ) : state === 'blocked' ? (
        <Notice tone="warn">
          Notifications are blocked for PlayGrow. To allow them, open your browser’s site settings for
          PlayGrow and set Notifications to Allow.
        </Notice>
      ) : state === 'on' ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-leaf">On for this phone</span>
          <Button variant="ghost" size="sm" busy={busy} onClick={() => change(false)}>
            <BellOff className="size-4" /> Turn off
          </Button>
        </div>
      ) : (
        <Button variant="secondary" size="sm" busy={busy} onClick={() => change(true)}>
          <Bell className="size-4" /> Turn on
        </Button>
      )}
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </div>
  );
}
