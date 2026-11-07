import { describe, expect, it } from 'vitest';
import type { AdminFamily } from '../data/types';
import {
  daysBetween,
  familyStage,
  funnel,
  isQuietHours,
  needsAHand,
  stageLabel,
  suggestedMessage,
  todaysRound,
  whatsappLink,
} from './families';

const TODAY = '2026-11-20';
const URL = 'https://app.example.test';

const child = (daysDone = 0, lastPlayedOn: string | null = null, nickname = 'Chiku') => ({
  id: nickname,
  nickname,
  band: 'A' as const,
  addedOn: '2026-11-10',
  daysDone,
  lastPlayedOn,
});

function family(overrides: Partial<AdminFamily> = {}): AdminFamily {
  return {
    id: 'f1',
    name: 'Meera',
    email: 'meera@example.test',
    phone: '+919876543210',
    language: 'en',
    reminderTime: '18:30',
    joinedAt: '2026-11-10T09:00:00Z',
    emailConfirmed: true,
    lastSignInAt: null,
    signInMethods: ['email'],
    consented: true,
    research: false,
    isAdmin: false,
    cohort: 'unsorted',
    lastContactAt: null,
    lastContactKind: null,
    children: [child()],
    ...overrides,
  };
}

describe('familyStage', () => {
  it.each([
    ['unconfirmed', { emailConfirmed: false }],
    ['setup', { consented: false }],
    ['no_child', { children: [] }],
    ['not_started', {}],
    ['played_today', { children: [child(3, TODAY)] }],
    ['playing', { children: [child(3, '2026-11-18')] }],
    ['quiet', { children: [child(3, '2026-11-17')] }],
    ['finished', { children: [child(20, '2026-11-17')] }],
  ] as const)('reads %s', (stage, overrides) => {
    expect(familyStage(family(overrides as Partial<AdminFamily>), TODAY)).toBe(stage);
  });

  it('keeps going while any child has days left, using the latest play', () => {
    const f = family({ children: [child(20, '2026-11-01', 'A'), child(4, '2026-11-19', 'B')] });
    expect(familyStage(f, TODAY)).toBe('playing');
  });

  it('says how long a family has been quiet', () => {
    expect(stageLabel(family({ children: [child(3, '2026-11-15')] }), TODAY)).toBe('Quiet for 5 days');
  });
});

describe('daysBetween', () => {
  it('counts calendar days, ignoring the time', () => {
    expect(daysBetween('2026-11-10T23:59:00Z', '2026-11-11')).toBe(1);
    expect(daysBetween(TODAY, TODAY)).toBe(0);
  });
});

describe('needsAHand', () => {
  const reasons = (f: AdminFamily) => needsAHand([f], TODAY).map((h) => h.reason);

  it('names what each family is stuck on', () => {
    expect(reasons(family({ emailConfirmed: false }))).toEqual(['Hasn’t confirmed their email']);
    expect(reasons(family({ consented: false }))).toEqual(['Didn’t finish setting up']);
    expect(reasons(family({ children: [] }))).toEqual(['Didn’t finish setting up']);
    expect(reasons(family())).toEqual(['Hasn’t played Day 1 yet']);
    expect(reasons(family({ children: [child(3, '2026-11-15')] }))).toEqual(['No game for 5 days']);
  });

  it('gives new families time before worrying', () => {
    expect(reasons(family({ joinedAt: `${TODAY}T08:00:00Z`, emailConfirmed: false }))).toEqual([]);
    expect(reasons(family({ joinedAt: '2026-11-19T08:00:00Z' }))).toEqual([]);
  });

  it('leaves out families doing fine, test accounts, founders and anyone just contacted', () => {
    expect(reasons(family({ children: [child(3, '2026-11-19')] }))).toEqual([]);
    expect(reasons(family({ emailConfirmed: false, cohort: 'test' }))).toEqual([]);
    expect(reasons(family({ emailConfirmed: false, isAdmin: true }))).toEqual([]);
    expect(reasons(family({ emailConfirmed: false, lastContactAt: '2026-11-19T10:00:00Z' }))).toEqual([]);
  });

  it('puts the longest wait first', () => {
    const list = needsAHand(
      [
        family({ id: 'recent', children: [child(3, '2026-11-16')] }),
        family({ id: 'longest', emailConfirmed: false }),
      ],
      TODAY,
    );
    expect(list.map((h) => h.family.id)).toEqual(['longest', 'recent']);
  });
});

describe('funnel', () => {
  it('counts everyone who reached each step or went past it', () => {
    const steps = funnel([
      family({ emailConfirmed: false, consented: false, children: [] }),
      family({ children: [] }),
      family(),
      family({ children: [child(8, TODAY)] }),
      family({ children: [child(20, TODAY)] }),
    ]);
    expect(Object.fromEntries(steps.map((s) => [s.label, s.count]))).toEqual({
      Joined: 5,
      'Confirmed email': 4,
      'Gave consent': 4,
      'Added a child': 3,
      'Played Day 1': 2,
      'Reached Day 7': 2,
      'Reached Day 14': 1,
      'Finished 20 days': 1,
    });
  });

  it('counts a family once, by its furthest child', () => {
    const steps = funnel([family({ children: [child(1, TODAY, 'A'), child(9, TODAY, 'B')] })]);
    expect(steps.find((s) => s.label === 'Reached Day 7')?.count).toBe(1);
    expect(steps.find((s) => s.label === 'Joined')?.count).toBe(1);
  });
});

describe('whatsappLink', () => {
  it('opens a chat with the number and the message', () => {
    const link = whatsappLink('+919876543210', 'Namaste Meera & family!');
    expect(link).toBe('https://wa.me/919876543210?text=Namaste%20Meera%20%26%20family!');
  });
});

describe('isQuietHours', () => {
  const at = (time: string) => new Date(`2026-11-20T${time}:00+05:30`);

  it('stops at 8:30 pm India time and starts again at 6 am', () => {
    expect(isQuietHours(at('20:29'))).toBe(false);
    expect(isQuietHours(at('20:30'))).toBe(true);
    expect(isQuietHours(at('23:00'))).toBe(true);
    expect(isQuietHours(at('05:59'))).toBe(true);
    expect(isQuietHours(at('06:00'))).toBe(false);
  });
});

describe('suggestedMessage', () => {
  const say = (f: AdminFamily) => suggestedMessage(f, TODAY, URL);

  it('fits where the family is', () => {
    expect(say(family())?.kind).toBe('welcome');
    expect(say(family({ children: [child(3, '2026-11-19')] }))?.kind).toBe('reminder');
    expect(say(family({ children: [child(3, '2026-11-15')] }))?.kind).toBe('checkin');
  });

  it('says nothing to families who already played, finished or haven’t set up', () => {
    expect(say(family({ children: [child(3, TODAY)] }))).toBeNull();
    expect(say(family({ children: [child(20, '2026-11-15')] }))).toBeNull();
    expect(say(family({ consented: false }))).toBeNull();
    expect(say(family({ emailConfirmed: false }))).toBeNull();
  });

  it('names the next day and every child still playing', () => {
    const text = say(
      family({ children: [child(3, '2026-11-19', 'Chiku'), child(5, '2026-11-19', 'Mini')] }),
    )?.text;
    expect(text).toContain('Chiku and Mini');
    expect(text).toContain('Day 4');
    expect(text).toContain(URL);
  });

  it('uses the parent’s language', () => {
    const text = say(family({ language: 'hi', children: [child(3, '2026-11-19')] }))?.text;
    expect(text).toContain('khel taiyaar hai');
  });

  it('never uses guilt or streak language, in either language', () => {
    const stages = [[], [child(3, '2026-11-19')], [child(3, '2026-11-01')]].flatMap((extra) =>
      (['en', 'hi'] as const).map((language) =>
        say(family({ language, ...(extra.length ? { children: extra } : {}) })),
      ),
    );
    expect(stages.every(Boolean)).toBe(true);
    for (const s of stages) {
      expect(s?.text).not.toMatch(/streak|missed|behind|lose|losing|don.t forget|sorry to see|last chance/i);
    }
  });
});

describe('todaysRound', () => {
  const ids = (list: AdminFamily[]) => list.map((f) => f.id);

  it('sorts families into due, done and no number', () => {
    const round = todaysRound(
      [
        family({ id: 'due' }),
        family({ id: 'done', lastContactAt: `${TODAY}T05:00:00Z` }),
        family({ id: 'none', phone: null }),
      ],
      TODAY,
    );
    expect(ids(round.due)).toEqual(['due']);
    expect(ids(round.done)).toEqual(['done']);
    expect(ids(round.noNumber)).toEqual(['none']);
  });

  it('asks again the next day', () => {
    const round = todaysRound([family({ id: 'x', lastContactAt: '2026-11-19T05:00:00Z' })], TODAY);
    expect(ids(round.due)).toEqual(['x']);
  });

  it('leaves out families who played today, finished, tests and founders', () => {
    const round = todaysRound(
      [
        family({ children: [child(2, TODAY)] }),
        family({ children: [child(20, '2026-11-10')] }),
        family({ cohort: 'test' }),
        family({ isAdmin: true }),
      ],
      TODAY,
    );
    expect(round).toEqual({ due: [], done: [], noNumber: [] });
  });

  it('orders by the time each parent prefers', () => {
    const round = todaysRound(
      [family({ id: 'late', reminderTime: '20:00' }), family({ id: 'early', reminderTime: '07:30' })],
      TODAY,
    );
    expect(ids(round.due)).toEqual(['early', 'late']);
  });
});
