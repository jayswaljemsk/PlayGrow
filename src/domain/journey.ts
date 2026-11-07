import type { BandId } from '../content/types';

export const PILOT_DAYS = 20;
/** Busy Parent SOS is introduced on Day 3 (ML2), Calm Corner on Day 11 (Doc 08). */
export const SOS_FROM_DAY = 3;
export const CALM_FROM_DAY = 11;

const BAND_RANGES: [BandId, number, number][] = [
  ['A', 24, 35],
  ['B', 36, 47],
  ['C', 48, 59],
  ['D', 60, 71],
];

/** Whole months between a birth month and a date (day of month ignored on purpose: we only store month/year). */
export function ageInMonths(birthYear: number, birthMonth: number, on: Date): number {
  return (on.getFullYear() - birthYear) * 12 + (on.getMonth() + 1 - birthMonth);
}

export type BandResult =
  | { ok: true; band: BandId; months: number }
  | { ok: false; months: number; reason: 'too_young' | 'too_old' };

/** Band is fixed from the child's age at pilot start (pilot scripts §1). */
export function bandFor(birthYear: number, birthMonth: number, on: Date): BandResult {
  const months = ageInMonths(birthYear, birthMonth, on);
  const hit = BAND_RANGES.find(([, lo, hi]) => months >= lo && months <= hi);
  if (hit) return { ok: true, band: hit[0], months };
  return { ok: false, months, reason: months < 24 ? 'too_young' : 'too_old' };
}

/**
 * The app's day starts at 3 am India time, so a game at 12:30 am still counts as
 * the evening before. Every family shares the same clock, wherever the phone is
 * set. IST is UTC+5:30, so the day begins at UTC+2:30 past midnight of that date.
 */
const DAY_OFFSET_MS = (5.5 - 3) * 60 * 60 * 1000;

/** The pilot date as YYYY-MM-DD. */
export function pilotDate(d: Date = new Date()): string {
  return new Date(d.getTime() + DAY_OFFSET_MS).toISOString().slice(0, 10);
}

export interface PlayRecord {
  day: number;
  playedOn: string;
}

export type DayStatus = 'done' | 'today' | 'waiting' | 'locked';

export interface JourneyState {
  /** Days completed so far. */
  done: number;
  /** The next day to play (1–20), or null when the pilot is complete. */
  nextDay: number | null;
  /** True when today's new game has already been played. */
  playedToday: boolean;
  complete: boolean;
  /** Highest day the parent has reached (for unlocking SOS / Calm Corner). */
  reachedDay: number;
}

/**
 * Pilot rules (enforced again in the database):
 * - Days are played in order. Missing a calendar day never skips content.
 * - At most one new day per child per local calendar day.
 * - Past days can always be replayed.
 */
export function journeyState(plays: PlayRecord[], today: string): JourneyState {
  const done = plays.length;
  const complete = done >= PILOT_DAYS;
  const playedToday = plays.some((p) => p.playedOn === today);
  return {
    done,
    nextDay: complete ? null : done + 1,
    playedToday,
    complete,
    reachedDay: Math.min(PILOT_DAYS, complete ? PILOT_DAYS : playedToday ? done : done + 1),
  };
}

export function dayStatus(day: number, state: JourneyState): DayStatus {
  if (day <= state.done) return 'done';
  if (day === state.nextDay) return state.playedToday ? 'waiting' : 'today';
  return 'locked';
}

/** First number in a duration like "5–8 min" → 5. Used for the Phone-Down chime. */
export function durationMinutes(duration: string): number {
  const n = Number(duration.match(/\d+/)?.[0]);
  return Number.isFinite(n) && n > 0 ? n : 5;
}

export type SurveyDue = 'baseline' | 'week1' | 'week2' | 'endline';

/**
 * Which survey (if any) to offer now (Doc 08: Day 0, Day 7, Day 14, Day 21).
 * Baseline only makes sense before any play. The endline opens when a child
 * finishes, or 21 days after the first play for families who stopped early.
 */
export function surveyDue(input: {
  researchOptIn: boolean;
  answered: string[];
  /** Most days played by any child in the family. */
  maxDone: number;
  firstPlayedOn: string | null;
  today: string;
}): SurveyDue | null {
  const { researchOptIn, answered, maxDone, firstPlayedOn, today } = input;
  if (!researchOptIn) return null;
  const open = (k: SurveyDue) => !answered.includes(k);
  const daysSinceFirst = firstPlayedOn
    ? Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${firstPlayedOn}T00:00:00Z`)) / 86_400_000)
    : 0;
  if (maxDone === 0) return open('baseline') ? 'baseline' : null;
  if ((maxDone >= PILOT_DAYS || daysSinceFirst >= 21) && open('endline')) return 'endline';
  if (maxDone >= PILOT_DAYS) return null;
  if (maxDone >= 14 && open('week2')) return 'week2';
  if (maxDone >= 7 && maxDone < 14 && open('week1')) return 'week1';
  return null;
}

/** Suggestion from the last rating (the only per-child logic, per Doc 09 §2). */
export function levelHint(
  lastRating: 'easy' | 'right' | 'hard' | null | undefined,
): 'easier' | 'harder' | null {
  if (lastRating === 'hard') return 'easier';
  if (lastRating === 'easy') return 'harder';
  return null;
}
