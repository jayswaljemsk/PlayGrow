// Saves voice notes on this device so they replay with no signal. The service
// worker (public/sw.js) reads from the same cache, including a media player's
// byte-range requests.
const AUDIO_CACHE = 'playgrow-audio-v1';

export async function isAudioSaved(src: string): Promise<boolean> {
  try {
    if (!('caches' in window)) return false;
    const cache = await caches.open(AUDIO_CACHE);
    return Boolean(await cache.match(src, { ignoreVary: true }));
  } catch {
    return false;
  }
}

/** Best effort: playback must never depend on this succeeding. */
export async function saveAudio(src: string): Promise<void> {
  try {
    if (!('caches' in window) || (await isAudioSaved(src))) return;
    const res = await fetch(src);
    if (res.status !== 200) return;
    const cache = await caches.open(AUDIO_CACHE);
    await cache.put(src, res);
  } catch {
    /* no signal or storage full: it will simply stream next time */
  }
}
