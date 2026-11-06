import { describe, expect, it } from 'vitest';
import { buildReminderIcs } from './reminder';

describe('buildReminderIcs', () => {
  it('starts today when the time is still ahead, and repeats for the pilot', () => {
    const ics = buildReminderIcs('18:30', new Date(2026, 10, 6, 9, 0));
    expect(ics).toContain('DTSTART:20261106T183000');
    expect(ics).toContain('RRULE:FREQ=DAILY;COUNT=20');
    expect(ics).toContain('BEGIN:VALARM');
  });
  it('starts tomorrow when today’s time has passed, across a month end', () => {
    expect(buildReminderIcs('18:30', new Date(2026, 10, 30, 20, 0))).toContain('DTSTART:20261201T183000');
  });
  it('uses the line endings calendar apps require', () => {
    expect(buildReminderIcs('07:05', new Date(2026, 10, 6, 6, 0))).toMatch(/^BEGIN:VCALENDAR\r\n/);
  });
});
