// The founders' content review: every game and parent tip in one list, the
// voice note files behind them, and the notes founders write while checking.
import type { BandId, Game, MicroLesson } from '../content/types';
import { AUDIO_LANGUAGES, type AudioLanguage, gameAudioFile, lessonAudioFile } from './audio';
import { MIN_SAMPLE } from './pilot';

export type ReviewItem =
  | { kind: 'game'; id: string; band: BandId; day: number; title: string; game: Game }
  | { kind: 'lesson'; id: string; band: null; day: number; title: string; lesson: MicroLesson };

export const gameItem = (game: Game): ReviewItem => ({
  kind: 'game',
  id: game.id,
  band: game.band,
  day: game.day,
  title: game.title,
  game,
});

export const lessonItem = (lesson: MicroLesson): ReviewItem => ({
  kind: 'lesson',
  id: lesson.id,
  band: null,
  day: lesson.day,
  title: lesson.title,
  lesson,
});

export const audioFileFor = (item: ReviewItem, lang: AudioLanguage) =>
  item.kind === 'game' ? gameAudioFile(item.id, lang) : lessonAudioFile(item.id, lang);

/** What the voice note says. Lessons without a spoken script yet have none. */
export function scriptFor(item: ReviewItem, lang: AudioLanguage): string | null {
  const script = item.kind === 'game' ? item.game.audioScript : item.lesson.audioScript;
  return script?.[lang]?.trim() || null;
}

export type Shelf = 'all' | BandId | 'lessons';
export type LanguageView = 'both' | AudioLanguage;
export type VoiceFilter = 'all' | 'missing' | 'found';

export interface ReviewFilter {
  shelf: Shelf;
  day: number | null;
  language: LanguageView;
  voice: VoiceFilter;
  search: string;
}

export const languagesIn = (view: LanguageView): readonly AudioLanguage[] =>
  view === 'both' ? AUDIO_LANGUAGES : [view];

/**
 * `found` answers whether a file is on the server: true, false, or undefined
 * while it hasn't been checked. Unchecked items stay in every voice filter.
 */
export function filterReview(
  items: ReviewItem[],
  filter: ReviewFilter,
  found: (file: string) => boolean | undefined,
): ReviewItem[] {
  const q = filter.search.trim().toLowerCase();
  return items.filter((item) => {
    if (filter.shelf === 'lessons' && item.kind !== 'lesson') return false;
    if (filter.shelf !== 'all' && filter.shelf !== 'lessons' && item.band !== filter.shelf) return false;
    if (filter.day !== null && item.day !== filter.day) return false;
    if (filter.voice !== 'all') {
      const states = languagesIn(filter.language).map((lang) => found(audioFileFor(item, lang)));
      if (filter.voice === 'missing' && !states.some((s) => s !== true)) return false;
      if (filter.voice === 'found' && !states.some((s) => s !== false)) return false;
    }
    if (!q) return true;
    const words = [item.id, item.title];
    if (item.kind === 'game') words.push(item.game.titleLocal ?? '', item.game.libraryId ?? '');
    return words.some((w) => w.toLowerCase().includes(q));
  });
}

/* ------------------------------------------------- Combined family feedback */

/** What families said about one game, added up. Fewer than MIN_SAMPLE plays carry no breakdown. */
export interface GameFeedback {
  plays: number;
  short?: number;
  happy?: number;
  neutral?: number;
  sad?: number;
  easy?: number;
  right?: number;
  hard?: number;
}

/**
 * Adds up plays per game. Below MIN_SAMPLE only the count is kept, so one
 * family's answers can never be read off a single game. Mirrors the database
 * function pilot_game_feedback.
 */
export function combineGameFeedback(
  plays: { gameId: string; version: string; enjoyment: string | null; levelFit: string | null }[],
): Record<string, GameFeedback> {
  const out: Record<string, Required<GameFeedback>> = {};
  for (const p of plays) {
    const g = out[p.gameId] ?? {
      plays: 0,
      short: 0,
      happy: 0,
      neutral: 0,
      sad: 0,
      easy: 0,
      right: 0,
      hard: 0,
    };
    out[p.gameId] = g;
    g.plays += 1;
    if (p.version === 'short') g.short += 1;
    if (p.enjoyment === 'happy' || p.enjoyment === 'neutral' || p.enjoyment === 'sad') g[p.enjoyment] += 1;
    if (p.levelFit === 'easy' || p.levelFit === 'right' || p.levelFit === 'hard') g[p.levelFit] += 1;
  }
  return Object.fromEntries(
    Object.entries(out).map(([id, g]) => [id, g.plays < MIN_SAMPLE ? { plays: g.plays } : g]),
  );
}

/* ------------------------------------------------------------ Review notes */

export const NOTE_TOPICS = [
  'Pronunciation',
  'Tone or pace',
  'Sound quality',
  'Voice differs from script',
  'Script wording',
  'Translation',
  'Safety',
  'Card text',
  'Other',
] as const;
export type NoteTopic = (typeof NOTE_TOPICS)[number];

export interface ReviewNote {
  id: string;
  itemId: string;
  itemTitle: string;
  /** Which voice note, or null for the written card. */
  lang: AudioLanguage | null;
  /** The voice note's file name, e.g. P-B-09-hi.mp3. */
  file: string | null;
  /** Seconds into the recording, when the problem is something heard. */
  at: number | null;
  topic: NoteTopic;
  text: string;
  createdAt: string;
  done: boolean;
}

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const LANG_NAME: Record<AudioLanguage, string> = { hi: 'Hindi', en: 'English' };

/** One line a founder can paste into WhatsApp or a fix request. */
export function formatNote(note: ReviewNote): string {
  const where = note.lang
    ? `${LANG_NAME[note.lang]} voice (${note.file})${note.at !== null ? ` at ${clock(note.at)}` : ''}`
    : 'Written card';
  return `${note.itemId} “${note.itemTitle}” · ${where} · ${note.topic}: ${note.text.trim()}`;
}

export function formatNotes(notes: ReviewNote[]): string {
  const open = notes.filter((n) => !n.done);
  if (!open.length) return '';
  return [
    `PlayGrow content review: ${open.length} ${open.length === 1 ? 'note' : 'notes'}`,
    ...open.map((n) => `- ${formatNote(n)}`),
  ].join('\n');
}
