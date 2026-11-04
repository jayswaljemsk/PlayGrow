import { describe, expect, it } from 'vitest';
import { bandFor, dayStatus, durationMinutes, journeyState, localDate } from './journey';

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
  it('formats the local date', () => {
    expect(localDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('reads the first minute value of a duration', () => {
    expect(durationMinutes('5–8 min')).toBe(5);
    expect(durationMinutes('15 min')).toBe(15);
    expect(durationMinutes('soon')).toBe(5);
  });
});
