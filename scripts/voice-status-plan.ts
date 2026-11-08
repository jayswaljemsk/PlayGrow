// Works out where every voice note stands, from what the app expects, what is in
// voice-output and what is live in the audio bucket. No files or network here.
import { createHash } from 'node:crypto';

export type Language = 'hi' | 'en';

export type VoiceState =
  /** In the bucket and the same as the local copy, or live with no local copy. */
  | 'live'
  /** In the bucket, but the local MP3 is different: upload it again. */
  | 'changed'
  /** MP3 made, not in the bucket yet. */
  | 'upload'
  /** Only the WAV is made: run voice-mp3.ps1. */
  | 'convert'
  /** Not made; the voice tool can make it now. */
  | 'make'
  /** Not made; a game still needs its voice direction written. */
  | 'no-direction'
  /** Not made; a micro-lesson has no voice script yet. */
  | 'no-script';

export const STATE_LABELS: Record<VoiceState, string> = {
  live: 'Live',
  changed: 'Changed since upload',
  upload: 'Ready to upload',
  convert: 'Needs MP3',
  make: 'Ready to make',
  'no-direction': 'Needs voice direction',
  'no-script': 'No voice script yet',
};

export interface Expected {
  /** File name without .mp3, such as P-A-06-hi or ML01-en. */
  name: string;
  language: Language;
  kind: 'game' | 'lesson';
  /** The pilot day the note is first needed. */
  day: number;
  /** Whether voice-notes.ts can make it today. */
  makeable: boolean;
  /** Why it can't be made, when it can't. */
  blocker?: 'no-direction' | 'no-script';
}

export interface LocalFile {
  mp3?: { bytes: number; etag: string; md5: string };
  wav: boolean;
}

/** What the bucket said; null when the file isn't there. */
export type LiveFile = { bytes: number; etag: string; uploaded?: string } | null;

export interface VoiceStatus extends Expected {
  state: VoiceState;
  /** Set when there is a live copy. */
  uploaded?: string;
  /** Set when a local MP3 exists and no live copy was found. */
  localOnly?: boolean;
  /** Live copy with nothing in voice-output to compare it with. */
  noLocalCopy?: boolean;
}

/** Hashes a file the two ways Supabase writes ETags: plain MD5, or MD5 of the MD5 for one-part uploads. */
export function fileHashes(data: Buffer) {
  const digest = createHash('md5').update(data).digest();
  return { md5: digest.toString('hex'), etag: `${createHash('md5').update(digest).digest('hex')}-1` };
}

/** True when the live copy is byte-for-byte the local file. Falls back to size if the ETag is another kind. */
export function sameFile(local: NonNullable<LocalFile['mp3']>, live: NonNullable<LiveFile>): boolean {
  const etag = live.etag.replace(/^W\//, '').replace(/"/g, '');
  if (etag === local.etag || etag === local.md5) return true;
  if (/^[0-9a-f]{32}(-\d+)?$/.test(etag)) return false;
  return live.bytes === local.bytes;
}

export function voiceStatus(
  expected: Expected[],
  local: Map<string, LocalFile>,
  live: Map<string, LiveFile> | undefined,
): VoiceStatus[] {
  return expected.map((item) => {
    const here = local.get(item.name);
    const there = live?.get(item.name);
    if (there) {
      const uploaded = there.uploaded;
      if (!here?.mp3) return { ...item, state: 'live', uploaded, noLocalCopy: true };
      return { ...item, state: sameFile(here.mp3, there) ? 'live' : 'changed', uploaded };
    }
    if (here?.mp3) return { ...item, state: 'upload', localOnly: live === undefined };
    if (here?.wav) return { ...item, state: 'convert' };
    if (item.makeable) return { ...item, state: 'make' };
    return { ...item, state: item.blocker ?? 'no-direction' };
  });
}

/**
 * The order to make notes in: every Hindi note before English, then by pilot day, with a
 * day's micro-lesson before its games (the founder's call, 8 Nov 2026), then band.
 */
export function makingOrder(a: Expected, b: Expected): number {
  if (a.language !== b.language) return a.language === 'hi' ? -1 : 1;
  if (a.day !== b.day) return a.day - b.day;
  if (a.kind !== b.kind) return a.kind === 'lesson' ? -1 : 1;
  return a.name.localeCompare(b.name);
}

/** The first notes, in order, whose requests fit in one day's budget. Always at least one. */
export function nextBatch<T extends { requests: number }>(queue: T[], budget: number): T[] {
  const batch: T[] = [];
  let used = 0;
  for (const item of queue) {
    if (batch.length > 0 && used + item.requests > budget) break;
    batch.push(item);
    used += item.requests;
  }
  return batch;
}

export function countByState(statuses: VoiceStatus[], language: Language) {
  const counts = Object.fromEntries(Object.keys(STATE_LABELS).map((s) => [s, 0])) as Record<
    VoiceState,
    number
  >;
  for (const s of statuses) if (s.language === language) counts[s.state] += 1;
  return counts;
}
