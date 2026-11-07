import { describe, expect, it } from 'vitest';
import {
  bandFor,
  dayStatus,
  durationMinutes,
  journeyState,
  levelHint,
  pilotDate,
  surveyDue,
} from './journey';

describe('bandFor', () => {
  const on = new Date(2026, 10, 4); // 4 Nov 2026
  it('maps age in months to the four pilot bands', () => {
    expect(bandFor(2024, 11, on)).toEqual({ ok: true, band: 'A', months: 24 });
    expect(bandFor(2023, 12, on)).toMatchObject({ band: 'A', months: 35 });
    expect(bandFor(2023, 11, on)).toMatchObject({ band: 'B', months: 36 });
    expect(bandFor(2022, 8, on)).toMatchObject({ band: 'C', months: 51 });
    expect(bandFor(2021, 1, on)).toMatchObject({ band: 'D', months: 70 });
  });
  it('rejects children outside the 2–5 pilot range', () => {
    expect(bandFor(2025, 1, on)).toMatchObject({ ok: false, reason: 'too_young' });
    expect(bandFor(2020, 10, on)).toMatchObject({ ok: false, reason: 'too_old' });
  });
});

describe('journeyState', () => {
  const today = '2026-11-04';
  it('starts at day 1', () => {
    const s = journeyState([], today);
    expect(s).toMatchObject({ done: 0, nextDay: 1, playedToday: false, reachedDay: 1 });
    expect(dayStatus(1, s)).toBe('today');
    expect(dayStatus(2, s)).toBe('locked');
  });
  it('waits until tomorrow after today’s game', () => {
    const s = journeyState([{ day: 1, playedOn: today }], today);
    expect(s).toMatchObject({ done: 1, nextDay: 2, playedToday: true, reachedDay: 1 });
    expect(dayStatus(1, s)).toBe('done');
    expect(dayStatus(2, s)).toBe('waiting');
  });
  it('never skips content after missed days', () => {
    const s = journeyState([{ day: 1, playedOn: '2026-10-20' }], today);
    expect(s.nextDay).toBe(2);
    expect(dayStatus(2, s)).toBe('today');
  });
  it('completes after 20 days', () => {
    const plays = Array.from({ length: 20 }, (_, i) => ({
      day: i + 1,
      playedOn: `2026-10-${String(i + 1).padStart(2, '0')}`,
    }));
    const s = journeyState(plays, today);
    expect(s).toMatchObject({ complete: true, nextDay: null, reachedDay: 20 });
  });
});

describe('helpers', () => {
  it.each([
    ['evening before midnight', '2026-11-06T22:00:00+05:30', '2026-11-06'],
    ['just after midnight still counts as the evening', '2026-11-07T00:30:00+05:30', '2026-11-06'],
    ['one minute before the new day', '2026-11-07T02:59:00+05:30', '2026-11-06'],
    ['the new day starts at 3 am IST', '2026-11-07T03:00:00+05:30', '2026-11-07'],
    ['morning', '2026-11-07T09:00:00+05:30', '2026-11-07'],
    ['same instant from a phone set to Nepal time', '2026-11-07T03:15:00+05:45', '2026-11-07'],
  ])('pilot date: %s', (_name, instant, expected) => {
    expect(pilotDate(new Date(instant))).toBe(expected);
  });
  it('reads the first minute value of a duration', () => {
    expect(durationMinutes('5–8 min')).toBe(5);
    expect(durationMinutes('15 min')).toBe(15);
    expect(durationMinutes('soon')).toBe(5);
  });
});

describe('surveyDue', () => {
  const base = {
    researchOptIn: true,
    answered: [] as string[],
    maxDone: 0,
    firstPlayedOn: null,
    today: '2026-11-30',
  };
  it('never asks parents who did not opt in', () => {
    expect(surveyDue({ ...base, researchOptIn: false })).toBeNull();
    expect(surveyDue({ ...base, researchOptIn: false, maxDone: 20 })).toBeNull();
  });
  it('asks baseline only before any play', () => {
    expect(surveyDue(base)).toBe('baseline');
    expect(surveyDue({ ...base, answered: ['baseline'] })).toBeNull();
    expect(surveyDue({ ...base, maxDone: 1, firstPlayedOn: '2026-11-29' })).toBeNull();
  });
  it('offers the weekly check-ins at day 7 and day 14', () => {
    expect(surveyDue({ ...base, maxDone: 7, firstPlayedOn: '2026-11-20' })).toBe('week1');
    expect(surveyDue({ ...base, maxDone: 7, firstPlayedOn: '2026-11-20', answered: ['week1'] })).toBeNull();
    expect(surveyDue({ ...base, maxDone: 15, firstPlayedOn: '2026-11-15' })).toBe('week2');
  });
  it('opens the endline at day 20, or 21 days after starting for families who stopped', () => {
    expect(surveyDue({ ...base, maxDone: 20, firstPlayedOn: '2026-11-10' })).toBe('endline');
    expect(surveyDue({ ...base, maxDone: 5, firstPlayedOn: '2026-11-09' })).toBe('endline');
    expect(
      surveyDue({ ...base, maxDone: 20, firstPlayedOn: '2026-11-10', answered: ['endline'] }),
    ).toBeNull();
  });
});

describe('levelHint', () => {
  it('suggests the easier or harder version from the last rating', () => {
    expect(levelHint('hard')).toBe('easier');
    expect(levelHint('easy')).toBe('harder');
    expect(levelHint('right')).toBeNull();
    expect(levelHint(null)).toBeNull();
  });
});
