// Turning phone notifications on and off for this device. The permission prompt only
// ever appears after a tap on "Turn on", never by itself (Doc 09 §3: no nagging).
import type { PushPurpose, Store } from '../data/types';

export type PushState =
  /** This browser can't receive notifications at all. */
  | 'unsupported'
  /** iPhone or iPad: notifications only work once PlayGrow is added to the Home Screen. */
  | 'needs-install'
  /** The person said no in the browser's own prompt; only browser settings can change it. */
  | 'blocked'
  | 'off'
  | 'on';

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** The service worker, if one is running. In development there isn't one. */
async function registration() {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

async function currentSubscription() {
  return (await registration())?.pushManager.getSubscription() ?? null;
}

export async function pushState(store: Store, purpose: PushPurpose): Promise<PushState> {
  if (!pushSupported()) return isApple() && !isInstalled() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const sub = await currentSubscription();
  if (!sub || Notification.permission !== 'granted') return 'off';
  const saved = await store.pushSubscriptions();
  return saved.some((s) => s.purpose === purpose && s.endpoint === sub.endpoint) ? 'on' : 'off';
}

function keyBytes(base64url: string) {
  const padded = `${base64url}${'='.repeat((4 - (base64url.length % 4)) % 4)}`
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export class PushSetupError extends Error {}

/** Asks for permission (from a tap), subscribes this device and saves it for `purpose`. */
export async function turnOnPush(store: Store, purpose: PushPurpose): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'blocked';
  if (permission !== 'granted') return 'off';

  const reg = await registration();
  if (!reg)
    throw new PushSetupError(
      'Notifications need the installed app or a normal browser tab. Please reload and try again.',
    );
  const res = await fetch('/api/push/key').catch(() => null);
  const { key } = ((await res?.json().catch(() => null)) ?? { key: null }) as { key: string | null };
  if (!key)
    throw new PushSetupError('Notifications aren’t switched on for PlayGrow yet. Please try again later.');

  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
  await store.savePushSubscription({
    purpose,
    endpoint: json.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
  });
  return 'on';
}

/** Stops `purpose` on this device. The browser subscription ends only when nothing else uses it. */
export async function turnOffPush(store: Store, purpose: PushPurpose): Promise<PushState> {
  const sub = await currentSubscription();
  if (!sub) return 'off';
  await store.forgetPushSubscription(purpose, sub.endpoint);
  const others = (await store.pushSubscriptions()).filter((s) => s.endpoint === sub.endpoint);
  if (others.length === 0) await sub.unsubscribe().catch(() => {});
  return 'off';
}
