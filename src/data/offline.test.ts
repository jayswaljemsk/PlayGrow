import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLocalData, SYNCED_EVENT, withOffline } from './offline';
import type { Play, Store } from './types';

const playInput = {
  childId: 'c1',
  day: 1,
  gameId: 'P-A-01',
  playedOn: '2026-11-06',
  version: 'full' as const,
};
const noInternet = () => new Error('No internet connection. Please try again.');

function setup() {
  const server: Play[] = [];
  const inner = {
    mode: 'live',
    getAccount: vi.fn(async () => null),
    listChildren: vi.fn(async () => [{ id: 'c1' }]),
    listPlays: vi.fn(async () => [...server]),
    logPlay: vi.fn(async (i: Partial<Play>) => {
      const p = { who: null, enjoyment: null, levelFit: null, note: null, ...i } as Play;
      server.push(p);
      return p;
    }),
    saveFeedback: vi.fn(async (id: string, f: Partial<Play>) => {
      const p = server.find((x) => x.id === id);
      if (p) Object.assign(p, f);
    }),
    logSkip: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    deleteAccount: vi.fn(async () => {}),
  };
  return { inner, server, store: withOffline(inner as unknown as Store) };
}

describe('offline layer', () => {
  let online: boolean;
  const events: Record<string, (() => void)[]> = {};

  beforeEach(() => {
    online = true;
    for (const k of Object.keys(events)) delete events[k];
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
    // Object.keys(localStorage) must list stored keys, as it does in a browser.
    vi.stubGlobal(
      'localStorage',
      new Proxy(storage, {
        ownKeys: () => [...data.keys()],
        getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
      }),
    );
    vi.stubGlobal('navigator', {
      get onLine() {
        return online;
      },
    });
    vi.stubGlobal('window', {
      addEventListener: (name: string, fn: () => void) => {
        events[name] = [...(events[name] ?? []), fn];
      },
      dispatchEvent: (e: Event) => {
        for (const fn of events[e.type] ?? []) fn();
      },
    });
    vi.stubGlobal(
      'Event',
      class {
        constructor(public type: string) {}
      },
    );
  });

  const goOnline = async () => {
    online = true;
    for (const fn of events.online ?? []) fn();
    await new Promise((r) => setTimeout(r, 0));
  };

  it('serves the last good copy when offline, and still fails with nothing saved', async () => {
    const { inner, store } = setup();
    expect(await store.listChildren()).toEqual([{ id: 'c1' }]);
    online = false;
    inner.listChildren.mockRejectedValue(noInternet());
    expect(await store.listChildren()).toEqual([{ id: 'c1' }]);

    inner.listPlays.mockRejectedValue(noInternet());
    await expect(store.listPlays()).rejects.toThrow(/internet/i);
  });

  it('does not hide real server errors behind old data', async () => {
    const { inner, store } = setup();
    await store.listChildren();
    inner.listChildren.mockRejectedValue(new Error('Something went wrong.'));
    await expect(store.listChildren()).rejects.toThrow('Something went wrong.');
  });

  it('keeps a game finished offline, shows it, and syncs it with feedback later', async () => {
    const { inner, server, store } = setup();
    await store.listPlays();
    online = false;
    inner.logPlay.mockRejectedValueOnce(noInternet());
    inner.saveFeedback.mockRejectedValueOnce(noInternet());
    inner.listPlays.mockRejectedValueOnce(noInternet());

    const play = await store.logPlay(playInput);
    await store.saveFeedback(play.id, { who: 'papa', enjoyment: 'happy', levelFit: 'right', note: null });

    const seen = await store.listPlays();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ day: 1, enjoyment: 'happy' });

    const synced = vi.fn();
    events[SYNCED_EVENT] = [synced];
    await goOnline();
    expect(server).toHaveLength(1);
    expect(server[0]).toMatchObject({ id: play.id, day: 1, enjoyment: 'happy', who: 'papa' });
    expect(synced).toHaveBeenCalledOnce();
    // Nothing is sent twice.
    await goOnline();
    expect(inner.logPlay).toHaveBeenCalledTimes(2); // the failed try + one sync
  });

  it('keeps the queue if the connection drops again mid-sync', async () => {
    const { inner, server, store } = setup();
    online = false;
    inner.logPlay.mockRejectedValueOnce(noInternet());
    await store.logPlay(playInput);
    online = true;
    inner.logPlay.mockRejectedValueOnce(noInternet());
    await goOnline();
    expect(server).toHaveLength(0);
    await goOnline();
    expect(server).toHaveLength(1);
  });

  it('drops an item the server refuses, instead of retrying forever', async () => {
    const { inner, store } = setup();
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    online = false;
    inner.logPlay.mockRejectedValueOnce(noInternet());
    await store.logPlay(playInput);
    inner.logPlay.mockRejectedValueOnce(new Error('Today’s new game is already done.'));
    await goOnline();
    const calls = inner.logPlay.mock.calls.length;
    await goOnline();
    expect(inner.logPlay.mock.calls.length).toBe(calls);
    quiet.mockRestore();
  });

  it('surfaces real errors when logging a game online', async () => {
    const { inner, store } = setup();
    inner.logPlay.mockRejectedValueOnce(new Error('Today’s new game is already done.'));
    await expect(store.logPlay(playInput)).rejects.toThrow(/already done/);
  });

  it('removes everything from this device on sign-out, but not the demo database', async () => {
    const { store } = setup();
    await store.listChildren();
    localStorage.setItem('playgrow-demo-v1', 'keep');
    localStorage.setItem('other-app', 'keep');
    await store.signOut();
    expect(localStorage.getItem('playgrow-offline-children')).toBeNull();
    expect(localStorage.getItem('playgrow-demo-v1')).toBe('keep');
    expect(localStorage.getItem('other-app')).toBe('keep');
    clearLocalData();
  });

  it('keeps the theme choice on sign-out, because it belongs to the device', async () => {
    const { store } = setup();
    await store.listChildren();
    localStorage.setItem('playgrow-theme', 'dark');
    await store.signOut();
    expect(localStorage.getItem('playgrow-offline-children')).toBeNull();
    expect(localStorage.getItem('playgrow-theme')).toBe('dark');
    clearLocalData();
  });
});
