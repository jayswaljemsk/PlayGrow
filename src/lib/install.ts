import { useEffect, useState } from 'react';

// The browser's install prompt (Chrome/Edge/Samsung on Android and desktop).
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

/** Remembered on this device once PlayGrow has been installed or opened as an app. */
const INSTALLED_KEY = 'playgrow-app-installed';
const rememberInstalled = () => {
  try {
    localStorage.setItem(INSTALLED_KEY, '1');
  } catch {
    /* ignore */
  }
};
const wasInstalled = () => {
  try {
    return localStorage.getItem(INSTALLED_KEY) === '1';
  } catch {
    return false;
  }
};

// Capture the event as early as possible; it fires once, often before React mounts.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    for (const l of listeners) l();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    rememberInstalled();
    for (const l of listeners) l();
  });
}

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

const isIOS = () =>
  typeof navigator !== 'undefined' &&
  /iphone|ipad|ipod/i.test(navigator.userAgent) &&
  !/crios|fxios|edgios/i.test(navigator.userAgent);

/** Whether PlayGrow can be installed here, and how. */
export function useInstallPrompt() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  const installed = isStandalone();
  if (installed) rememberInstalled();
  return {
    installed,
    /** Installed on this device, though this visit is in the browser. */
    installedBefore: !installed && wasInstalled(),
    /** Android / desktop: one-tap install is available. */
    canPrompt: !installed && deferred !== null,
    /** iPhone Safari: install is manual (Share → Add to Home Screen). */
    iosManual: !installed && isIOS(),
    /** True if installed, false if the parent said no, null if this browser can't offer it now. */
    async install(): Promise<boolean | null> {
      if (!deferred) return null;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      for (const l of listeners) l();
      return outcome === 'accepted';
    },
  };
}
