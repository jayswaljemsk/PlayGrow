// The founder portal's reading of each family: where they are, who may need a
// hand, and the kind message to send. Parents never see these labels, and the
// messages must pass the project's test: would a kind grandmother say it?
import type { AdminChild, AdminFamily, Language, ResultScope } from '../data/types';
import { PILOT_DAYS } from './journey';

export type Stage =
  | 'unconfirmed'
  | 'setup'
  | 'no_child'
  | 'not_started'
  | 'played_today'
  | 'playing'
  | 'quiet'
  | 'finished';

/** After this many days without a game, a family is worth a friendly check-in. */
export const QUIET_AFTER_DAYS = 3;

export function daysBetween(from: string, to: string): number {
  const day = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
  return Math.round((day(to) - day(from)) / 86_400_000);
}

export function lastPlayed(f: AdminFamily): string | null {
  return (
    f.children
      .map((c) => c.lastPlayedOn)
      .filter((d): d is string => Boolean(d))
      .sort()
      .at(-1) ?? null
  );
}

export function familyStage(f: AdminFamily, today: string): Stage {
  if (!f.emailConfirmed) return 'unconfirmed';
  if (!f.consented) return 'setup';
  if (f.children.length === 0) return 'no_child';
  if (f.children.every((c) => c.daysDone >= PILOT_DAYS)) return 'finished';
  const last = lastPlayed(f);
  if (!last) return 'not_started';
  if (last === today) return 'played_today';
  return daysBetween(last, today) >= QUIET_AFTER_DAYS ? 'quiet' : 'playing';
}

export function stageLabel(f: AdminFamily, today: string): string {
  const stage = familyStage(f, today);
  if (stage === 'quiet') return `Quiet for ${daysBetween(lastPlayed(f) ?? today, today)} days`;
  return {
    unconfirmed: 'Email not confirmed',
    setup: 'Setting up',
    no_child: 'No child added',
    not_started: 'Ready for Day 1',
    played_today: 'Played today',
    playing: 'Playing',
    finished: 'Finished 20 days',
    quiet: '',
  }[stage];
}

export interface Helping {
  family: AdminFamily;
  reason: string;
  waitingDays: number;
}

/** Families stuck at a step, longest wait first. Test accounts and anyone just contacted are left out. */
export function needsAHand(families: AdminFamily[], today: string): Helping[] {
  const out: Helping[] = [];
  for (const family of families) {
    if (family.cohort === 'test' || family.isAdmin) continue;
    if (family.lastContactAt && daysBetween(family.lastContactAt, today) < 2) continue;
    const joined = daysBetween(family.joinedAt, today);
    const stage = familyStage(family, today);
    if (stage === 'unconfirmed' && joined >= 1) {
      out.push({ family, reason: 'Hasn’t confirmed their email', waitingDays: joined });
    } else if ((stage === 'setup' || stage === 'no_child') && joined >= 1) {
      out.push({ family, reason: 'Didn’t finish setting up', waitingDays: joined });
    } else if (stage === 'not_started' && joined >= 2) {
      out.push({ family, reason: 'Hasn’t played Day 1 yet', waitingDays: joined });
    } else if (stage === 'quiet') {
      const quiet = daysBetween(lastPlayed(family) ?? today, today);
      out.push({ family, reason: `No game for ${quiet} days`, waitingDays: quiet });
    }
  }
  return out.sort((a, b) => b.waitingDays - a.waitingDays);
}

/** The same rule the database applies to the results, for numbers worked out here. */
export function countsInResults(f: AdminFamily, scope: ResultScope): boolean {
  if (f.isAdmin) return false;
  return scope === 'recruited' ? f.cohort === 'recruited' : f.cohort !== 'test';
}

export interface FunnelStep {
  label: string;
  count: number;
}

/** How far families have come. Each step counts everyone who reached it or went past. */
export function funnel(families: AdminFamily[]): FunnelStep[] {
  const most = (f: AdminFamily) => Math.max(0, ...f.children.map((c) => c.daysDone));
  const count = (test: (f: AdminFamily) => boolean) => families.filter(test).length;
  return [
    { label: 'Joined', count: families.length },
    { label: 'Confirmed email', count: count((f) => f.emailConfirmed) },
    { label: 'Gave consent', count: count((f) => f.consented) },
    { label: 'Added a child', count: count((f) => f.children.length > 0) },
    { label: 'Played Day 1', count: count((f) => most(f) >= 1) },
    { label: 'Reached Day 7', count: count((f) => most(f) >= 7) },
    { label: 'Reached Day 14', count: count((f) => most(f) >= 14) },
    { label: 'Finished 20 days', count: count((f) => most(f) >= PILOT_DAYS) },
  ];
}

const phoneDigits = (phone: string) => phone.replace(/\D/g, '');

export const whatsappLink = (phone: string, message: string) =>
  `https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(message)}`;

/**
 * The research sets "never after 8:30 pm" for reminders. Morning opens at 6 am,
 * the earliest time the app lets a parent choose. India time, as the app's day is.
 */
export function isQuietHours(now: Date = new Date()): boolean {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return time < '06:00' || time >= '20:30';
}

function joinNames(names: string[], language: Language): string {
  if (names.length < 2) return names[0] ?? '';
  const and = language === 'hi' ? 'aur' : 'and';
  return `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`;
}

/** Children with days still to play. */
export const stillPlaying = (f: AdminFamily): AdminChild[] =>
  f.children.filter((c) => c.daysDone < PILOT_DAYS);

export type MessageKind = 'welcome' | 'reminder' | 'checkin' | 'game';

export interface Suggestion {
  kind: Exclude<MessageKind, 'game'>;
  text: string;
}

/** A short, kind note that fits where the family is. Null when there's nothing to say. */
export function suggestedMessage(f: AdminFamily, today: string, appUrl: string): Suggestion | null {
  const stage = familyStage(f, today);
  const kids = stillPlaying(f);
  const names = joinNames(
    kids.map((c) => c.nickname),
    f.language,
  );
  const hi = f.language === 'hi';
  if (stage === 'not_started') {
    return {
      kind: 'welcome',
      text: hi
        ? `Namaste ${f.name}! PlayGrow team se. ${names} ka pehla khel taiyaar hai, jab aapke paas 5 minute hon. Koi jaldi nahi. ${appUrl}`
        : `Namaste ${f.name}! This is the PlayGrow team. ${names}’s first game is ready, whenever you have 5 minutes. No hurry at all. ${appUrl}`,
    };
  }
  if (stage === 'playing') {
    const next = Math.min(...kids.map((c) => c.daysDone)) + 1;
    return {
      kind: 'reminder',
      text: hi
        ? `Namaste ${f.name}! ${names} ka Day ${next} ka khel taiyaar hai, jab aapko theek lage. ${appUrl}`
        : `Namaste ${f.name}! ${names}’s Day ${next} game is ready, whenever suits you. ${appUrl}`,
    };
  }
  if (stage === 'quiet') {
    return {
      kind: 'checkin',
      text: hi
        ? `Namaste ${f.name}! Umeed hai ghar par sab theek hai. Agar PlayGrow mein kuch mushkil lag raha ho, toh bas yahan bata dijiye, hum madad karenge. ${names} ka agla khel jab chahein tab khel sakte hain.`
        : `Namaste ${f.name}! Hope all is well at home. If anything about PlayGrow isn’t working for you, just reply here and we’ll help. ${names}’s next game is there whenever you’d like it.`,
    };
  }
  return null;
}

export interface Round {
  /** Waiting for a message today. */
  due: AdminFamily[];
  /** Already messaged today. Nobody gets two in a day. */
  done: AdminFamily[];
  /** Would be due, but shared no number. */
  noNumber: AdminFamily[];
}

/** Today's list of families to message, by the time each parent said suits them. */
export function todaysRound(families: AdminFamily[], today: string): Round {
  const round: Round = { due: [], done: [], noNumber: [] };
  const byTime = [...families].sort((a, b) => a.reminderTime.localeCompare(b.reminderTime));
  for (const f of byTime) {
    if (f.cohort === 'test' || f.isAdmin) continue;
    const contactedToday = f.lastContactAt ? f.lastContactAt.slice(0, 10) === today : false;
    if (contactedToday) {
      round.done.push(f);
      continue;
    }
    if (!['not_started', 'playing', 'quiet'].includes(familyStage(f, today))) continue;
    (f.phone ? round.due : round.noNumber).push(f);
  }
  return round;
}
