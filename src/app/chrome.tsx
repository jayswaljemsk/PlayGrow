// Small pieces shared by the landing page and the app. This file is part of the
// first download, so it must stay light: never import game content from here.
import { Button, Logo, Spinner } from '../components/ui';
import { useFamily } from './family';

/** Branded loading screen shown while the app or a screen loads. */
export function FullPageSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5">
        <span className="animate-breathe-soft">
          <Logo withWord={false} className="[&_svg]:size-16" />
        </span>
        <div className="flex items-center gap-2 text-sm font-medium text-ink-3">
          <Spinner className="size-4 text-neel" /> Getting today’s game ready…
        </div>
      </div>
    </div>
  );
}

export function DemoBanner() {
  const { store } = useFamily();
  if (store.mode !== 'demo') return null;
  return (
    <div className="bg-haldi-soft px-4 py-1.5 text-center text-xs font-medium text-ink-2">
      Demo mode: everything stays in this browser. Nothing is sent anywhere.
    </div>
  );
}

/** Couldn't reach the server and nothing is saved on this device yet. */
export function LoadFailed() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-5 px-6">
      <Logo />
      <h1 className="text-[32px] leading-tight font-semibold">We can’t reach PlayGrow right now</h1>
      <p className="text-ink-2">
        Please check your internet connection and try again. Your progress is safe.
      </p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </div>
  );
}
