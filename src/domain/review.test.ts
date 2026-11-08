import { describe, expect, it } from 'vitest';
import { getBand, getMicroLessons } from '../content';
import {
  audioFileFor,
  clock,
  combineGameFeedback,
  filterReview,
  formatNote,
  formatNotes,
  gameItem,
  lessonItem,
  type ReviewFilter,
  type ReviewNote,
  scriptFor,
} from './review';

const items = [
  ...(['A', 'B', 'C', 'D'] as const).flatMap((b) => getBand(b).games.map(gameItem)),
  ...getMicroLessons().map(lessonItem),
];
const none: ReviewFilter = { shelf: 'all', day: null, language: 'both', voice: 'all', search: '' };
const ids = (f: Partial<ReviewFilter>, found: (file: string) => boolean | undefined = () => undefined) =>
  filterReview(items, { ...none, ...f }, found).map((i) => i.id);

describe('content review list', () => {
  it('holds all 80 games and 12 parent tips', () => {
    expect(items.filter((i) => i.kind === 'game')).toHaveLength(80);
    expect(items.filter((i) => i.kind === 'lesson')).toHaveLength(12);
  });

  it('names voice files the way the recording guide does', () => {
    const b9 = items.find((i) => i.id === 'P-B-09');
    const ml1 = items.find((i) => i.id === 'ML1');
    expect(b9 && audioFileFor(b9, 'hi')).toBe('P-B-09-hi.mp3');
    expect(ml1 && audioFileFor(ml1, 'en')).toBe('ML01-en.mp3');
  });

  it('has a spoken script in both languages for every game', () => {
    for (const item of items.filter((i) => i.kind === 'game')) {
      expect(scriptFor(item, 'hi'), item.id).toBeTruthy();
      expect(scriptFor(item, 'en'), item.id).toBeTruthy();
    }
  });

  it('filters by age group, lessons and day', () => {
    expect(ids({ shelf: 'B', day: 9 })).toEqual(['P-B-09']);
    expect(ids({ shelf: 'lessons' })).toHaveLength(12);
    expect(ids({ day: 1 })).toEqual(['P-A-01', 'P-B-01', 'P-C-01', 'P-D-01', 'ML1']);
  });

  it('searches ids and titles, ignoring capitals', () => {
    expect(ids({ search: 'p-c-20' })).toEqual(['P-C-20']);
    const title = getMicroLessons()[2]?.title ?? '';
    expect(ids({ search: title.toUpperCase() })).toContain('ML3');
  });

  it('finds the items still waiting for a voice note in the chosen language', () => {
    const live = new Set(['P-A-01-hi.mp3', 'P-A-01-en.mp3', 'P-A-02-hi.mp3']);
    const found = (file: string) => live.has(file);
    const day1or2 = { shelf: 'A' as const, search: 'P-A-0', day: null };
    expect(ids({ ...day1or2, voice: 'found' }, found)).toEqual(['P-A-01', 'P-A-02']);
    expect(ids({ ...day1or2, voice: 'missing', language: 'hi' }, found)).not.toContain('P-A-02');
    expect(ids({ ...day1or2, voice: 'missing', language: 'en' }, found)).toContain('P-A-02');
    expect(ids({ ...day1or2, voice: 'missing' }, found)).not.toContain('P-A-01');
  });

  it('keeps unchecked files in every voice filter', () => {
    expect(ids({ voice: 'missing' })).toHaveLength(92);
    expect(ids({ voice: 'found' })).toHaveLength(92);
  });
});

describe('combined family feedback', () => {
  const play = (gameId: string, enjoyment: string | null, levelFit: string | null, version = 'full') => ({
    gameId,
    version,
    enjoyment,
    levelFit,
  });

  it('adds up answers once enough families have played', () => {
    const plays = [
      play('P-A-01', 'happy', 'right'),
      play('P-A-01', 'happy', 'hard'),
      play('P-A-01', 'neutral', 'right', 'short'),
      play('P-A-01', null, null),
      play('P-A-01', 'sad', 'easy'),
    ];
    expect(combineGameFeedback(plays)['P-A-01']).toEqual({
      plays: 5,
      short: 1,
      happy: 2,
      neutral: 1,
      sad: 1,
      easy: 1,
      right: 2,
      hard: 1,
    });
  });

  it('keeps only the count while too few have played to stay anonymous', () => {
    expect(combineGameFeedback([play('P-B-02', 'sad', 'hard')])).toEqual({ 'P-B-02': { plays: 1 } });
  });
});

describe('review notes', () => {
  const note: ReviewNote = {
    id: '1',
    itemId: 'P-B-09',
    itemTitle: 'Ginti Everywhere',
    lang: 'hi',
    file: 'P-B-09-hi.mp3',
    at: 83.6,
    topic: 'Pronunciation',
    text: ' “katori” sounds like “kotari” ',
    createdAt: '2026-11-08T10:00:00Z',
    done: false,
  };

  it('writes clock times as minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(83.6)).toBe('1:23');
  });

  it('says exactly where the problem is', () => {
    expect(formatNote(note)).toBe(
      'P-B-09 “Ginti Everywhere” · Hindi voice (P-B-09-hi.mp3) at 1:23 · Pronunciation: “katori” sounds like “kotari”',
    );
    expect(formatNote({ ...note, lang: null, file: null, at: null, topic: 'Card text' })).toContain(
      '· Written card · Card text:',
    );
  });

  it('copies only open notes, under a heading', () => {
    const text = formatNotes([note, { ...note, id: '2', done: true }]);
    expect(text.split('\n')).toHaveLength(2);
    expect(text).toMatch(/^PlayGrow content review: 1 note\n- P-B-09/);
    expect(formatNotes([{ ...note, done: true }])).toBe('');
  });
});
