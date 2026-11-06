import { Check, Headphones, MoonStar, Share, Smartphone, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useInstallPrompt } from '../lib/install';
import { Button, Card } from './ui';

function useDismissed(key: string): [boolean, () => void] {
  const storageKey = `playgrow-dismissed-${key}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });
  return [
    dismissed,
    () => {
      setDismissed(true);
      try {
        localStorage.setItem(storageKey, '1');
      } catch {
        /* ignore */
      }
    },
  ];
}

function DismissButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 transition hover:bg-paper-2 hover:text-ink"
    >
      <X className="size-4" />
    </button>
  );
}

/** First-day guide: what a PlayGrow day looks like, in three steps. */
export function HowItWorksCard() {
  const [dismissed, dismiss] = useDismissed('how-it-works');
  if (dismissed) return null;
  const steps: { icon: ReactNode; title: string; text: string }[] = [
    {
      icon: <Headphones className="size-5" />,
      title: 'Read or listen',
      text: 'One minute: what you need, what to say, and a short voice note.',
    },
    {
      icon: <MoonStar className="size-5" />,
      title: 'Phone down, play',
      text: 'Phone-Down Mode dims the screen and chimes softly when time is up.',
    },
    {
      icon: <Check className="size-5" />,
      title: 'Three quick taps',
      text: 'Tell us how it went. We suggest an easier or harder way next time.',
    },
  ];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-neel uppercase">Your first day</p>
          <h2 className="mt-1 text-xl font-semibold">How a PlayGrow day works</h2>
        </div>
        <DismissButton onClick={dismiss} label="Hide this guide" />
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3 rounded-2xl bg-paper-2/70 p-3 sm:flex-col">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-neel-soft text-neel">
              {s.icon}
            </span>
            <span>
              <span className="block text-sm font-semibold">
                {i + 1}. {s.title}
              </span>
              <span className="mt-0.5 block text-sm leading-snug text-ink-3">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** "Add to home screen" so PlayGrow opens like an app. */
export function InstallCard() {
  const { canPrompt, iosManual, install } = useInstallPrompt();
  const [dismissed, dismiss] = useDismissed('install');
  const [showIosSteps, setShowIosSteps] = useState(false);
  if (dismissed || (!canPrompt && !iosManual)) return null;
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-haldi-soft text-terra">
          <Smartphone className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Add PlayGrow to your home screen</p>
          <p className="mt-0.5 text-sm text-ink-3">Opens like an app, works offline, no app store needed.</p>
        </div>
        <DismissButton onClick={dismiss} label="Hide install tip" />
      </div>
      {canPrompt ? (
        <Button size="sm" className="mt-4" onClick={() => void install()}>
          Install PlayGrow
        </Button>
      ) : showIosSteps ? (
        <ol className="mt-4 space-y-2 text-sm text-ink-2">
          <li className="flex items-center gap-2">
            <span className="font-semibold">1.</span> Tap <Share className="size-4 text-neel" /> Share at the
            bottom of Safari
          </li>
          <li>
            <span className="font-semibold">2.</span> Choose{' '}
            <span className="font-semibold">Add to Home Screen</span>
          </li>
          <li>
            <span className="font-semibold">3.</span> Tap <span className="font-semibold">Add</span>
          </li>
        </ol>
      ) : (
        <Button size="sm" variant="secondary" className="mt-4" onClick={() => setShowIosSteps(true)}>
          Show me how
        </Button>
      )}
    </Card>
  );
}
