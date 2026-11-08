// Offline layer around the live store (research Doc 08 §10: patchy networks and
// low-end phones). Reads fall back to the last good copy on this device; a
// finished game or feedback is queued and synced when the connection returns.
// Everything here is cleared on sign-out and account deletion.
import type { Account, Feedback, Play, SkipReason, Store } from './types';

type Pending =
  | {
      type: 'play';
      play: Play;
    }
  | { type: 'feedback'; playId: string; feedback: Feedback }
  | { type: 'favourite'; playId: string; favourite: boolean }
  | { type: 'skip'; input: { childId: string; skippedOn: string; reason: SkipReason } };

const PREFIX = 'playgrow-';
const QUEUE_KEY = `${PREFIX}offline-queue`;
const ACCOUNT_KEY = `${PREFIX}offline-account`;
/** Fired after queued work reaches the server, so screens can refresh. */
export const SYNCED_EVENT = 'playgrow-synced';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app keeps working online */
  }
}

/** Not family data: demo mode has its own store; the theme and the installed app belong to the device. */
const KEEP_ON_SIGN_OUT = ['playgrow-demo-v1', 'playgrow-theme', 'playgrow-app-installed'];

/** Removes everything this device stored for the signed-in family. */
export function clearLocalData() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX) && !KEEP_ON_SIGN_OUT.includes(k)) localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}

const isOfflineError = (err: unknown) =>
  !navigator.onLine || (err instanceof Error && /no internet/i.test(err.message));

export function withOffline(inner: Store): Store {
  const queue = () => read<Pending[]>(QUEUE_KEY) ?? [];
  const saveQueue = (q: Pending[]) => write(QUEUE_KEY, q);
  const enqueue = (item: Pending) => saveQueue([...queue(), item]);

  /** Read through: remember good answers, fall back to them when offline. */
  async function cached<T>(name: string, load: () => Promise<T>): Promise<T> {
    const key = `${PREFIX}offline-${name}`;
    try {
      const value = await load();
      write(key, value);
      return value;
    } catch (err) {
      if (isOfflineError(err)) {
        const copy = read<T>(key);
        if (copy !== null) return copy;
      }
      throw err;
    }
  }

  let flushing = false;
  async function flush() {
    if (flushing || !navigator.onLine) return;
    flushing = true;
    let sent = 0;
    try {
      for (const item of queue()) {
        try {
          if (item.type === 'play') {
            const { play } = item;
            await inner.logPlay({
              id: play.id,
              childId: play.childId,
              day: play.day,
              gameId: play.gameId,
              playedOn: play.playedOn,
              version: play.version,
            });
          } else if (item.type === 'feedback') {
            await inner.saveFeedback(item.playId, item.feedback);
          } else if (item.type === 'favourite') {
            await inner.setFavourite(item.playId, item.favourite);
          } else {
            await inner.logSkip(item.input);
          }
        } catch (err) {
          if (isOfflineError(err)) return; // Still offline: keep the rest for later.
          // The server refused this item (e.g. already recorded): don't retry forever.
          console.error('[offline] dropped queued item', item.type, err);
        }
        saveQueue(queue().slice(1));
        sent += 1;
      }
    } finally {
      flushing = false;
      if (sent) window.dispatchEvent(new Event(SYNCED_EVENT));
    }
  }

  window.addEventListener('online', () => void flush());
  // A queue left over from an earlier visit is sent as soon as the app opens.
  void Promise.resolve().then(flush);

  return {
    ...inner,
    async getAccount() {
      const account = await inner.getAccount();
      if (account) {
        write(ACCOUNT_KEY, account);
        return account;
      }
      // An expired session can't refresh without internet: not a real sign-out.
      return navigator.onLine ? null : read<Account>(ACCOUNT_KEY);
    },
    getProfile: () => cached('profile', () => inner.getProfile()),
    getConsentState: () => cached('consent', () => inner.getConsentState()),
    listChildren: () => cached('children', () => inner.listChildren()),
    listSurveys: () => cached('surveys', () => inner.listSurveys()),
    async listPlays() {
      const server = await cached('plays', () => inner.listPlays());
      // Show games finished offline straight away, with any queued feedback.
      const plays = [...server];
      for (const item of queue()) {
        if (item.type === 'play' && !plays.some((p) => p.id === item.play.id)) plays.push(item.play);
        if (item.type === 'feedback' || item.type === 'favourite') {
          const i = plays.findIndex((p) => p.id === item.playId);
          const existing = plays[i];
          const change = item.type === 'feedback' ? item.feedback : { favourite: item.favourite };
          if (existing) plays[i] = { ...existing, ...change };
        }
      }
      return plays;
    },
    async logPlay(input) {
      const id = input.id ?? crypto.randomUUID();
      try {
        return await inner.logPlay({ ...input, id });
      } catch (err) {
        if (!isOfflineError(err)) throw err;
        const play: Play = { ...input, id, who: null, enjoyment: null, levelFit: null, note: null };
        enqueue({ type: 'play', play });
        return play;
      }
    },
    async saveFeedback(playId, feedback) {
      try {
        await inner.saveFeedback(playId, feedback);
      } catch (err) {
        if (!isOfflineError(err)) throw err;
        enqueue({ type: 'feedback', playId, feedback });
      }
    },
    async setFavourite(playId, favourite) {
      try {
        await inner.setFavourite(playId, favourite);
      } catch (err) {
        if (!isOfflineError(err)) throw err;
        enqueue({ type: 'favourite', playId, favourite });
      }
    },
    async logSkip(input) {
      try {
        await inner.logSkip(input);
      } catch (err) {
        if (!isOfflineError(err)) throw err;
        enqueue({ type: 'skip', input });
      }
    },
    async signOut() {
      await inner.signOut();
      clearLocalData();
    },
    async deleteAccount() {
      await inner.deleteAccount();
      clearLocalData();
    },
  };
}
