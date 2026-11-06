// A daily calendar event with an alert, as a standard .ics file. Works on every
// phone with no notification permission, server or account (Doc 08 §4: at most
// one reminder a day, none after 8:30 pm).
import { PILOT_DAYS } from '../domain/journey';

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;

/** `time` is "HH:MM" in the parent's local time. Starts today if still ahead, else tomorrow. */
export function buildReminderIcs(time: string, now: Date = new Date(), days: number = PILOT_DAYS): string {
  const [h = 18, m = 30] = time.split(':').map(Number);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  if (start <= now) start.setDate(start.getDate() + 1);
  const local = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${pad(h)}${pad(m)}00`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PlayGrow//Pilot reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:playgrow-daily-${local}@playgrow`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${local}`,
    'DURATION:PT10M',
    `RRULE:FREQ=DAILY;COUNT=${days}`,
    'SUMMARY:PlayGrow: one small game today',
    'DESCRIPTION:Ten minutes together. Missed a day? That’s fine\\, the game will wait.',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    'DESCRIPTION:PlayGrow: one small game today',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadReminder(time: string) {
  const blob = new Blob([buildReminderIcs(time)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'playgrow-daily-reminder.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
