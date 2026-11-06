import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Button, Logo } from '../components/ui';

const RELOAD_KEY = 'playgrow-chunk-reload';

/** A new deploy replaces old script files; a tab still open on the old version must reload. */
function isStaleBundleError(err: unknown) {
  return (
    err instanceof Error &&
    /dynamically imported module|importing a module script|Loading chunk/i.test(err.message)
  );
}

/** Shown instead of a raw crash. The error itself goes to the console, never to the parent. */
export function ErrorPage() {
  const error = useRouteError();
  const stale = isStaleBundleError(error);

  useEffect(() => {
    console.error('[app] screen failed', error);
    if (!stale) return;
    // Reload once to fetch the new version; the flag stops a reload loop if that fails too.
    try {
      if (!sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        window.location.reload();
      }
    } catch {
      /* ignore */
    }
  }, [error, stale]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-5 px-6">
      <Logo />
      <h1 className="text-[32px] leading-tight font-semibold">
        {stale ? 'PlayGrow has been updated' : 'Something went wrong on this screen'}
      </h1>
      <p className="text-ink-2">
        {stale
          ? 'Reload to get the latest version. Your progress is safe.'
          : 'This one is on us, not you. Your progress is safe. Try again, and if it keeps happening, please tell us.'}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => window.location.reload()}>Try again</Button>
        <Button variant="secondary" onClick={() => window.location.assign('/today')}>
          Go to Today
        </Button>
      </div>
    </div>
  );
}
