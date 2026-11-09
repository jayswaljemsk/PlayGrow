// Runs the real migration in an in-process Postgres (PGlite) with a minimal
// stand-in for Supabase's auth schema, then checks the security rules as
// different signed-in users.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
let db: PGlite;

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) {
  await db.exec('reset role');
  if (user) {
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  } else {
    await db.exec(`set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  }
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text,
      email_confirmed_at timestamptz,
      last_sign_in_at timestamptz,
      created_at timestamptz not null default now(),
      raw_user_meta_data jsonb default '{}',
      raw_app_meta_data jsonb default '{}'
    );
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    -- No default table grants: this mirrors a project with "Automatically expose
    -- new tables" turned off, so the migration's own grants must be enough.
  `);
  const sql = readFileSync(join(import.meta.dirname, 'migrations', '20261104000000_init.sql'), 'utf8');
  await db.exec(sql);
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261106000000_pilot_measurement.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261107000000_google_first_name.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261107010000_parent_phone.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261107020000_founder_portal.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261108000000_play_favourite.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261108010000_game_feedback.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261109010000_push_notifications.sql'), 'utf8'),
  );
  await db.exec(
    readFileSync(join(import.meta.dirname, 'migrations', '20261109020000_founder_invite.sql'), 'utf8'),
  );
  await db.exec(`
    insert into auth.users (id, raw_user_meta_data) values
      ('${A}', '{"display_name":"Asha"}'), ('${B}', '{"display_name":"Binod"}');
  `);
});

describe('database security rules', () => {
  it('creates a profile on sign-up without assuming consent', async () => {
    const rows = await as(A, 'select display_name from profiles');
    expect(rows).toEqual([{ display_name: 'Asha' }]);
    expect(await as(A, 'select * from consents')).toHaveLength(0);
  });

  it.each([
    ['the name typed at sign-up', { display_name: 'Asha', full_name: 'Someone Else' }, 'Asha'],
    ['only the first word of a Google name', { full_name: 'Priya Devi Sharma' }, 'Priya'],
    ['Google’s other name field', { name: 'Ravi Kumar' }, 'Ravi'],
    ['a kind default for a blank name', { full_name: '   ' }, 'Parent'],
    ['a kind default for no name', {}, 'Parent'],
    ['a shortened name that fits the limit', { full_name: 'x'.repeat(80) }, 'x'.repeat(60)],
  ])('a new profile uses %s', async (_name, metadata, expected) => {
    const id = '00000000-0000-4000-8000-0000000000f1';
    await db.query('insert into auth.users (id, raw_user_meta_data) values ($1, $2)', [
      id,
      JSON.stringify(metadata),
    ]);
    const { rows } = await db.query('select display_name from public.profiles where id = $1', [id]);
    await db.query('delete from auth.users where id = $1', [id]);
    expect(rows).toEqual([{ display_name: expected }]);
  });

  it('refuses child profiles until the parent has consented', async () => {
    await expect(
      as(
        A,
        `insert into children (user_id, nickname, birth_year, birth_month, band) values ($1,'Mini',2023,5,'A')`,
        [A],
      ),
    ).rejects.toThrow(/row-level security/);
    await as(
      A,
      `insert into consents (user_id, policy_version, is_adult, is_parent_or_guardian, pilot_research) values ($1,'2026-11',true,true,true)`,
      [A],
    );
    await as(
      A,
      `insert into children (user_id, nickname, birth_year, birth_month, band) values ($1,'Mini',2023,5,'A')`,
      [A],
    );
    expect(await as(A, 'select nickname from children')).toHaveLength(1);
  });

  it('never shows one family the data of another', async () => {
    await as(
      B,
      `insert into consents (user_id, policy_version, is_adult, is_parent_or_guardian, pilot_research) values ($1,'2026-11',true,true,false)`,
      [B],
    );
    await as(
      B,
      `insert into children (user_id, nickname, birth_year, birth_month, band) values ($1,'Bablu',2021,1,'C')`,
      [B],
    );
    expect(await as(A, 'select nickname from children')).toEqual([{ nickname: 'Mini' }]);
    expect(await as(B, 'select nickname from children')).toEqual([{ nickname: 'Bablu' }]);
    expect(await as(A, 'select * from profiles')).toHaveLength(1);
    // A cannot attach a child to B's account
    await expect(
      as(
        A,
        `insert into children (user_id, nickname, birth_year, birth_month, band) values ($1,'X',2022,1,'B')`,
        [B],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('gives signed-out visitors nothing', async () => {
    await expect(as(null, 'select * from children')).rejects.toThrow(/permission denied/);
    await expect(as(null, 'select * from profiles')).rejects.toThrow(/permission denied/);
  });

  it('enforces the pilot day rules in the database', async () => {
    const [mini] = await as<{ id: string }>(A, 'select id from children');
    const play = (day: number, game: string, date: string) =>
      as(
        A,
        `insert into plays (user_id, child_id, day, game_id, played_on, version) values ($1,$2,$3,$4,$5,'full')`,
        [A, mini?.id, day, game, date],
      );
    await expect(play(2, 'P-A-02', today())).rejects.toThrow(/locked/);
    await expect(play(1, 'P-C-01', today())).rejects.toThrow(/does not match/);
    await expect(play(1, 'P-A-01', addDays(today(), 5))).rejects.toThrow(/out of range/);
    await play(1, 'P-A-01', today());
    await expect(play(2, 'P-A-02', today())).rejects.toThrow(/already done/);
    await play(2, 'P-A-02', addDays(today(), 1));
    expect(await as(A, 'select day from plays order by day')).toEqual([{ day: 1 }, { day: 2 }]);
  });

  it('lets parents edit feedback but not rewrite history', async () => {
    await as(A, `update plays set enjoyment = 'happy', note = 'Loved it' where day = 1`);
    expect(await as(A, 'select enjoyment from plays where day = 1')).toEqual([{ enjoyment: 'happy' }]);
    await expect(as(A, 'update plays set day = 5 where day = 1')).rejects.toThrow(/permission denied/);
    await expect(as(A, `update children set band = 'D'`)).rejects.toThrow(/permission denied/);
    await expect(as(A, 'delete from consents')).rejects.toThrow(/permission denied/);
  });

  it('lets parents heart their own played games, and no one else’s', async () => {
    await as(A, 'update plays set favourite = true where day = 1');
    expect(await as(A, 'select favourite from plays where day = 1')).toEqual([{ favourite: true }]);
    await as(A, 'update plays set favourite = false where day = 1');
    expect(await as(A, 'select favourite from plays where day = 1')).toEqual([{ favourite: false }]);
    // Family B's update finds nothing to change, so A's choice stays.
    await as(B, 'update plays set favourite = true');
    expect(await as(A, 'select favourite from plays where day = 1')).toEqual([{ favourite: false }]);
  });

  it('keeps the founder summary for admins only', async () => {
    await expect(as(A, 'select pilot_summary()')).rejects.toThrow(/Not allowed/);
    await db.exec(`insert into admins (user_id) values ('${B}')`);
    const [row] = await as<{ pilot_summary: { families: number } }>(B, 'select pilot_summary()');
    // The founder's own account is left out of the results.
    expect(row?.pilot_summary.families).toBe(1);
  });

  it('rejects unknown analytics events', async () => {
    await as(A, `insert into events (user_id, name) values ($1, 'audio_played')`, [A]);
    await expect(
      as(A, `insert into events (user_id, name) values ($1, 'child_location')`, [A]),
    ).rejects.toThrow();
    // Parents can write events but never read them back.
    await expect(as(A, 'select * from events')).rejects.toThrow(/permission denied/);
    await expect(as(A, 'select * from admins')).rejects.toThrow(/permission denied/);
  });

  it('deletes everything when a parent deletes the account', async () => {
    await as(A, 'select delete_my_account()');
    await db.exec('reset role');
    const left = await db.query(`select
      (select count(*) from children where user_id = '${A}') c,
      (select count(*) from plays where user_id = '${A}') p,
      (select count(*) from profiles where id = '${A}') pr,
      (select count(*) from consents where user_id = '${A}') co`);
    expect(left.rows[0]).toEqual({ c: 0, p: 0, pr: 0, co: 0 });
    expect(await as(B, 'select nickname from children')).toEqual([{ nickname: 'Bablu' }]);
  });
});

describe('pilot measurement', () => {
  const C = '00000000-0000-0000-0000-00000000000c';
  const D = '00000000-0000-0000-0000-00000000000d';
  const consent = (u: string, research: boolean) =>
    as(
      u,
      `insert into consents (user_id, policy_version, is_adult, is_parent_or_guardian, pilot_research) values ($1,'2026-11',true,true,${research})`,
      [u],
    );
  const survey = (u: string, kind: string, answers: object) =>
    as(u, `insert into surveys (user_id, kind, answers) values ($1,$2,$3)`, [
      u,
      kind,
      JSON.stringify(answers),
    ]);

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id) values ('${C}'), ('${D}')`);
    await consent(C, true);
    await consent(D, false);
  });

  it('keeps survey answers private to each family and allows one per kind', async () => {
    await survey(C, 'baseline', { know_play: 2, ideas_tired: 2, enjoy_play: 2, handover_days: 6 });
    expect(await as(D, 'select * from surveys')).toEqual([]);
    expect(await as(C, 'select kind from surveys')).toEqual([{ kind: 'baseline' }]);
    await expect(survey(C, 'baseline', { know_play: 1 })).rejects.toThrow(/duplicate|unique/);
    await expect(survey(C, 'made_up', {})).rejects.toThrow();
    await expect(as(null, 'select * from surveys')).rejects.toThrow(/permission denied/);
  });

  it('counts only research opt-ins in survey results, using the latest choice', async () => {
    await survey(C, 'endline', {
      know_play: 4,
      ideas_tired: 4,
      enjoy_play: 5,
      handover_days: 3,
      disappointed: 'very',
      nps: 9,
      instead_of_phone: 'often',
    });
    await survey(D, 'endline', {
      know_play: 1,
      ideas_tired: 1,
      enjoy_play: 1,
      handover_days: 7,
      disappointed: 'not',
      nps: 1,
    });
    const [row] = await as<{ pilot_summary: { surveys: Record<string, unknown> } }>(
      B,
      'select pilot_summary()',
    );
    const s = row?.pilot_summary.surveys;
    expect(s?.endline_total).toBe(1);
    expect(s?.very_disappointed).toBe(1);
    expect(s?.nps_promoters).toBe(1);
    expect(Number(s?.handover_days_baseline)).toBe(6);

    // C withdraws: their answers leave the results immediately.
    await consent(C, false);
    const [after] = await as<{ pilot_summary: { surveys: Record<string, unknown> } }>(
      B,
      'select pilot_summary()',
    );
    expect(after?.pilot_summary.surveys.endline_total).toBe(0);
    await consent(C, true);
  });

  it('exports anonymously, and only for founders', async () => {
    await expect(as(D, 'select pilot_export()')).rejects.toThrow(/Not allowed/);
    const [row] = await as<{ pilot_export: { surveys: Record<string, unknown>[] } }>(
      B,
      'select pilot_export()',
    );
    const text = JSON.stringify(row?.pilot_export);
    expect(row?.pilot_export.surveys.length).toBeGreaterThan(0);
    expect(text).not.toContain(C);
    expect(text).not.toContain('Bablu');
    expect(text).not.toContain('note');
  });
});

describe('parent phone number', () => {
  const P = '00000000-0000-4000-8000-0000000000e1';
  const Q = '00000000-0000-4000-8000-0000000000e2';
  const NUMBER = '+919876543210';
  const setPhone = (user: string, value: string | null) =>
    as(user, 'update profiles set phone = $1 where id = $2', [value, user]);

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id) values ('${P}'), ('${Q}');`);
  });

  it('starts empty, and a parent can save and remove their own', async () => {
    expect(await as(P, 'select phone from profiles')).toEqual([{ phone: null }]);
    await setPhone(P, NUMBER);
    expect(await as(P, 'select phone from profiles')).toEqual([{ phone: NUMBER }]);
    await setPhone(P, null);
    expect(await as(P, 'select phone from profiles')).toEqual([{ phone: null }]);
  });

  it('is invisible and untouchable to other families and signed-out visitors', async () => {
    await setPhone(P, NUMBER);
    expect(await as(Q, 'select phone from profiles')).toEqual([{ phone: null }]);
    await as(Q, 'update profiles set phone = $1 where id = $2', ['+911111111111', P]);
    expect(await as(P, 'select phone from profiles')).toEqual([{ phone: NUMBER }]);
    await expect(as(null, 'select phone from profiles')).rejects.toThrow(/permission denied/);
  });

  it.each(['9876543210', '+0123456789', '+91', 'call me', `+91${'1'.repeat(20)}`])(
    'refuses %s',
    async (bad) => {
      await expect(setPhone(Q, bad)).rejects.toThrow(/check constraint/);
    },
  );

  it('stays out of the anonymous export and the founder summary', async () => {
    await setPhone(P, NUMBER);
    const [row] = await as<{ pilot_export: unknown }>(B, 'select pilot_export()');
    expect(JSON.stringify(row?.pilot_export)).not.toContain(NUMBER);
    const [summary] = await as<{ pilot_summary: unknown }>(B, 'select pilot_summary()');
    expect(JSON.stringify(summary?.pilot_summary)).not.toContain(NUMBER);
  });

  it('is deleted with the account', async () => {
    await db.query('delete from auth.users where id = $1', [P]);
    const { rows } = await db.query('select 1 from public.profiles where phone = $1', [NUMBER]);
    expect(rows).toEqual([]);
  });
});

describe('founder portal', () => {
  const FOUNDER = '00000000-0000-4000-8000-0000000000a1';
  const PARENT = '00000000-0000-4000-8000-0000000000a2';
  const TESTER = '00000000-0000-4000-8000-0000000000a3';
  const SECRET_NOTE = 'private moment note';
  type Family = {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    email_confirmed: boolean;
    consented: boolean;
    cohort: string;
    sign_in_methods: string[];
    last_contact_kind: string | null;
    children: { nickname: string; band: string; days_done: number; last_played_on: string | null }[];
  };
  const families = async () => {
    const [row] = await as<{ admin_families: Family[] }>(FOUNDER, 'select admin_families()');
    return row?.admin_families ?? [];
  };
  const family = async (id: string) => (await families()).find((f) => f.id === id);
  const summary = async (scope?: string) => {
    const sql = scope ? `select pilot_summary('${scope}')` : 'select pilot_summary()';
    const [row] = await as<{ pilot_summary: { families: number; metrics: { plays: number } } }>(FOUNDER, sql);
    return row?.pilot_summary;
  };

  beforeAll(async () => {
    await db.exec(`
      insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values
        ('${FOUNDER}', 'founder@example.test', now(), '{"display_name":"Founder"}', '{"providers":["email"]}'),
        ('${PARENT}', 'parent@example.test', now(), '{"display_name":"Meera"}', '{"providers":["google"]}'),
        ('${TESTER}', 'tester@example.test', null, '{"display_name":"Tester"}', '{"providers":["email"]}');
      insert into admins (user_id) values ('${FOUNDER}');
      insert into consents (user_id, policy_version, is_adult, is_parent_or_guardian, pilot_research)
        values ('${PARENT}', '2026-11', true, true, false);
      update profiles set phone = '+919876543210' where id = '${PARENT}';
      insert into children (id, user_id, nickname, birth_year, birth_month, band) values
        ('00000000-0000-4000-8000-0000000000c1', '${PARENT}', 'Chiku', 2023, 3, 'A');
      alter table plays disable trigger plays_rules;
      insert into plays (user_id, child_id, day, game_id, played_on, version, enjoyment, level_fit, note) values
        ('${PARENT}', '00000000-0000-4000-8000-0000000000c1', 1, 'P-A-01', '2026-11-10', 'full', 'happy', 'easy',
         '${SECRET_NOTE}');
      alter table plays enable trigger plays_rules;
    `);
  });

  it('shows a family what they need for support', async () => {
    const f = await family(PARENT);
    expect(f).toMatchObject({
      name: 'Meera',
      email: 'parent@example.test',
      phone: '+919876543210',
      email_confirmed: true,
      consented: true,
      cohort: 'unsorted',
      sign_in_methods: ['google'],
    });
    expect(f?.children).toEqual([
      expect.objectContaining({ nickname: 'Chiku', band: 'A', days_done: 1, last_played_on: '2026-11-10' }),
    ]);
    expect((await family(TESTER))?.email_confirmed).toBe(false);
  });

  it('never includes notes, feedback, survey answers or birth dates', async () => {
    const text = JSON.stringify(await family(PARENT));
    expect(text).not.toContain(SECRET_NOTE);
    expect(text).not.toContain('happy');
    expect(text).not.toContain('level_fit');
    expect(text).not.toContain('birth');
    expect(text).not.toContain('answers');
  });

  it.each([
    ['admin_families()'],
    ['admin_activity()'],
    [`admin_set_cohort('${PARENT}', 'test')`],
    [`admin_record('${PARENT}', 'whatsapp_opened', 'reminder')`],
  ])('refuses %s to a parent', async (call) => {
    await expect(as(PARENT, `select ${call}`)).rejects.toThrow(/Not allowed/);
  });

  it.each([
    ['admin_families()'],
    ['admin_activity()'],
    [`admin_set_cohort('${PARENT}', 'test')`],
    [`admin_record('${PARENT}', 'whatsapp_opened', 'reminder')`],
    ['is_admin()'],
  ])('refuses %s to a signed-out visitor', async (call) => {
    await expect(as(null, `select ${call}`)).rejects.toThrow(/permission denied/);
  });

  it.each(['admin_log', 'admin_family_tags', 'admin_invites'])('keeps %s closed', async (table) => {
    await expect(as(FOUNDER, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    await expect(as(PARENT, `select * from ${table}`)).rejects.toThrow(/permission denied/);
  });

  it('tells each person only about themselves', async () => {
    expect(await as(FOUNDER, 'select is_admin() as yes')).toEqual([{ yes: true }]);
    expect(await as(PARENT, 'select is_admin() as yes')).toEqual([{ yes: false }]);
  });

  it('leaves test families out of the results, and can narrow to recruited families', async () => {
    const before = await summary();
    await as(FOUNDER, `select admin_set_cohort('${TESTER}', 'test')`);
    expect((await summary())?.families).toBe((before?.families ?? 0) - 1);

    expect((await summary('recruited'))?.families).toBe(0);
    await as(FOUNDER, `select admin_set_cohort('${PARENT}', 'recruited')`);
    const recruited = await summary('recruited');
    expect(recruited?.families).toBe(1);
    expect(recruited?.metrics.plays).toBe(1);
    expect((await family(PARENT))?.cohort).toBe('recruited');

    await as(FOUNDER, `select admin_set_cohort('${PARENT}', 'unsorted')`);
    expect((await family(PARENT))?.cohort).toBe('unsorted');
    await expect(as(FOUNDER, `select admin_set_cohort('${PARENT}', 'nonsense')`)).rejects.toThrow(/check/);
  });

  it('logs what founders do, and only known actions', async () => {
    await as(FOUNDER, `select admin_record('${PARENT}', 'whatsapp_opened', 'reminder')`);
    await expect(as(FOUNDER, `select admin_record('${PARENT}', 'made_up', null)`)).rejects.toThrow(
      /Unknown action/,
    );
    expect((await family(PARENT))?.last_contact_kind).toBe('reminder');

    const [row] = await as<{ admin_activity: Record<string, string>[] }>(FOUNDER, 'select admin_activity()');
    const entries = row?.admin_activity ?? [];
    expect(entries.map((e) => e.action)).toEqual(
      expect.arrayContaining(['viewed_families', 'whatsapp_opened', 'cohort_changed']),
    );
    expect(entries.find((e) => e.action === 'whatsapp_opened')).toMatchObject({
      admin_email: 'founder@example.test',
      family_name: 'Meera',
      detail: 'reminder',
    });
  });

  it('logs opening the list only once in 30 minutes', async () => {
    await families();
    await families();
    const { rows } = await db.query(
      `select count(*)::int as n from admin_log where action = 'viewed_families'`,
    );
    expect(rows).toEqual([{ n: 1 }]);
  });

  describe('founder accounts by email', () => {
    const SUPPORT = '00000000-0000-4000-8000-0000000000a4';
    const isFounder = async () => {
      const { rows } = await db.query('select 1 from admins where user_id = $1', [SUPPORT]);
      return rows.length === 1;
    };

    it('waits until the address is confirmed, so nobody can claim it by signing up', async () => {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [
        SUPPORT,
        'playgrow.support@gmail.com',
      ]);
      expect(await isFounder()).toBe(false);
      await db.query('update auth.users set email_confirmed_at = now() where id = $1', [SUPPORT]);
      expect(await isFounder()).toBe(true);
    });

    it('promotes a Google sign-in straight away, whatever the capitals', async () => {
      await db.query('delete from auth.users where id = $1', [SUPPORT]);
      await db.query('insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())', [
        SUPPORT,
        'PlayGrow.Support@gmail.com',
      ]);
      expect(await isFounder()).toBe(true);
      await db.query('delete from auth.users where id = $1', [SUPPORT]);
    });

    it('promotes nobody else', async () => {
      const { rows } = await db.query(
        `select 1 from admins a join auth.users u on u.id = a.user_id where u.email = 'parent@example.test'`,
      );
      expect(rows).toEqual([]);
    });
  });

  it('forgets a family that leaves, but keeps the record of what was done', async () => {
    await db.query('delete from auth.users where id = $1', [PARENT]);
    const { rows } = await db.query(`select family_id from admin_log where action = 'whatsapp_opened'`);
    expect(rows).toEqual([{ family_id: null }]);
    expect(await family(PARENT)).toBeUndefined();
    const tags = await db.query('select 1 from admin_family_tags where user_id = $1', [PARENT]);
    expect(tags.rows).toEqual([]);
  });
});

describe('combined feedback per game', () => {
  const FOUNDER = '00000000-0000-4000-8000-0000000000f0';
  const TEST_FAMILY = '00000000-0000-4000-8000-0000000000f9';
  const families = Array.from({ length: 5 }, (_, i) => `00000000-0000-4000-8000-0000000000f${i + 1}`);
  const NOTE = 'a private moment';
  type Feedback = Record<string, Record<string, number>>;
  const feedback = async (scope?: string) => {
    const sql = scope ? `select pilot_game_feedback('${scope}') as f` : 'select pilot_game_feedback() as f';
    const [row] = await as<{ f: Feedback }>(FOUNDER, sql);
    return row?.f ?? {};
  };

  beforeAll(async () => {
    const everyone = [...families, TEST_FAMILY];
    await db.exec(`
      insert into auth.users (id) values ('${FOUNDER}'), ${everyone.map((u) => `('${u}')`).join(', ')};
      insert into admins (user_id) values ('${FOUNDER}');
      insert into admin_family_tags (user_id, cohort) values ('${TEST_FAMILY}', 'test');
      insert into consents (user_id, policy_version, is_adult, is_parent_or_guardian, pilot_research)
        select id, '2026-11', true, true, false from auth.users where id in (${everyone.map((u) => `'${u}'`).join(', ')});
      insert into children (id, user_id, nickname, birth_year, birth_month, band)
        select id, id, 'Kid', 2022, 1, 'C' from auth.users where id in (${everyone.map((u) => `'${u}'`).join(', ')});
      alter table plays disable trigger plays_rules;
      insert into plays (user_id, child_id, day, game_id, played_on, version, enjoyment, level_fit, note)
        select id, id, 1, 'P-C-01', '2026-11-10', 'full', 'happy', 'hard', '${NOTE}'
        from auth.users where id in (${everyone.map((u) => `'${u}'`).join(', ')});
      insert into plays (user_id, child_id, day, game_id, played_on, version, enjoyment, level_fit)
        values ('${families[0]}', '${families[0]}', 2, 'P-C-02', '2026-11-11', 'short', 'sad', 'easy');
      alter table plays enable trigger plays_rules;
    `);
  });

  it('adds up each game, leaving out test families', async () => {
    const f = await feedback();
    expect(f['P-C-01']).toEqual({
      plays: 5,
      short: 0,
      happy: 5,
      neutral: 0,
      sad: 0,
      easy: 0,
      right: 0,
      hard: 5,
    });
  });

  it('shows only a count while fewer than five have played', async () => {
    expect((await feedback())['P-C-02']).toEqual({ plays: 1 });
  });

  it('never carries notes or who played', async () => {
    const text = JSON.stringify(await feedback());
    expect(text).not.toContain(NOTE);
    for (const id of families) expect(text).not.toContain(id);
  });

  it('can narrow to recruited families', async () => {
    expect((await feedback('recruited'))['P-C-01']).toBeUndefined();
  });

  it('is for founders only', async () => {
    await expect(as(families[0] ?? '', 'select pilot_game_feedback()')).rejects.toThrow(/Not allowed/);
    await expect(as(null, 'select pilot_game_feedback()')).rejects.toThrow(/permission denied/);
  });
});

describe('phone notifications', () => {
  const MUM = '00000000-0000-4000-8000-00000000a0e1';
  const DAD = '00000000-0000-4000-8000-00000000a0e2';
  const BOSS = '00000000-0000-4000-8000-00000000a0e3';
  const MUM_CHILD = '00000000-0000-4000-8000-00000000a0e4';
  const DAD_CHILD = '00000000-0000-4000-8000-00000000a0e5';
  const TOKEN = 'test-worker-token';
  const key = 'B'.repeat(87);
  const secret = 'A'.repeat(22);
  const device = (name: string) => `https://push.example.test/${name}`;

  /** A whole-hour time zone where it is around midday now, so reminder times never pass 8:30 pm. */
  const middayZone = () => {
    let offset = 12 - new Date().getUTCHours();
    if (offset > 14) offset -= 24;
    if (offset < -12) offset += 24;
    // POSIX names flip the sign: Etc/GMT-5 is five hours ahead of UTC.
    return offset >= 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
  };
  const zone = middayZone();

  type Message = { kind: string; endpoint: string; name?: string; names?: string[] };
  const work = async (token = TOKEN) => {
    const [row] = await as<{ push_work: Message[] }>(null, 'select push_work($1)', [token]);
    return row?.push_work ?? [];
  };
  const kind = async (k: string) => (await work()).filter((m) => m.kind === k);
  const save = (user: string | null, purpose: string, endpoint: string, tz = zone) =>
    as(user, 'select save_push_subscription($1, $2, $3, $4, $5)', [purpose, endpoint, key, secret, tz]);
  /** Puts the parent's reminder a minute ago on the device's clock. */
  const remindNow = (user: string) =>
    db.query(
      `update profiles set reminder_time = ((now() at time zone $2)::time - interval '1 minute') where id = $1`,
      [user, zone],
    );

  beforeAll(async () => {
    await db.exec(`
      insert into auth.users (id, raw_user_meta_data) values
        ('${MUM}', '{"display_name":"Kavya"}'), ('${DAD}', '{"display_name":"Rohit"}'),
        ('${BOSS}', '{"display_name":"Boss"}');
      insert into admins (user_id) values ('${BOSS}');
      insert into consents (user_id, policy_version, is_adult, is_parent_or_guardian, pilot_research) values
        ('${MUM}', '2026-11', true, true, false), ('${DAD}', '2026-11', true, true, false);
      insert into children (id, user_id, nickname, birth_year, birth_month, band) values
        ('${MUM_CHILD}', '${MUM}', 'Pari', 2023, 3, 'A'), ('${DAD_CHILD}', '${DAD}', 'Golu', 2022, 6, 'B');
      insert into push_worker (token_sha256) values (encode(sha256('${TOKEN}'::bytea), 'hex'));
    `);
  });

  it('lets a parent turn notifications on and off for their own phone only', async () => {
    await save(MUM, 'parent', device('mum'));
    expect(await as(MUM, 'select purpose, endpoint from push_subscriptions')).toEqual([
      { purpose: 'parent', endpoint: device('mum') },
    ]);
    expect(await as(DAD, 'select endpoint from push_subscriptions')).toHaveLength(0);
    // Another family can't remove it.
    await as(DAD, 'select forget_push_subscription($1, $2)', ['parent', device('mum')]);
    expect(await as(MUM, 'select endpoint from push_subscriptions')).toHaveLength(1);
    await as(MUM, 'select forget_push_subscription($1, $2)', ['parent', device('mum')]);
    expect(await as(MUM, 'select endpoint from push_subscriptions')).toHaveLength(0);
  });

  it('keeps subscription keys and the Worker token out of reach of the app', async () => {
    await save(MUM, 'parent', device('mum'));
    await expect(as(MUM, 'select p256dh from push_subscriptions')).rejects.toThrow(/permission denied/);
    await expect(as(MUM, 'select * from push_worker')).rejects.toThrow(/permission denied/);
    await expect(
      as(
        MUM,
        `insert into push_subscriptions (user_id, purpose, endpoint, p256dh, auth) values ($1, 'parent', 'https://x', $2, $3)`,
        [MUM, key, secret],
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it('moves a phone to whoever signs in on it next', async () => {
    await save(MUM, 'parent', device('shared'));
    await save(DAD, 'parent', device('shared'));
    expect(
      await as(MUM, 'select endpoint from push_subscriptions where endpoint = $1', [device('shared')]),
    ).toHaveLength(0);
    expect(await as(DAD, 'select endpoint from push_subscriptions')).toEqual([
      { endpoint: device('shared') },
    ]);
    await as(DAD, 'select forget_push_subscription($1, $2)', ['parent', device('shared')]);
  });

  it('saves founder alerts for founders only, and refuses unknown time zones', async () => {
    await expect(save(MUM, 'founder', device('sneaky'))).rejects.toThrow(/Not allowed/);
    await expect(save(MUM, 'parent', device('mars'), 'Mars/Olympus')).rejects.toThrow(/Unknown time zone/);
    await expect(save(null, 'parent', device('anon'))).rejects.toThrow(/permission denied/);
    await save(BOSS, 'founder', device('boss'));
    expect(await as(BOSS, 'select purpose from push_subscriptions')).toEqual([{ purpose: 'founder' }]);
  });

  it('only answers the Worker with the right token', async () => {
    await expect(work('wrong token')).rejects.toThrow(/Not allowed/);
    await expect(as(MUM, 'select push_work($1)', [TOKEN])).rejects.toThrow(/permission denied/);
  });

  it('reminds a parent once, at their time, and not after a child has played today', async () => {
    await save(MUM, 'parent', device('mum'));
    await save(DAD, 'parent', device('dad'));
    await remindNow(MUM);
    await remindNow(DAD);
    await db.exec(`
      alter table plays disable trigger plays_rules;
      insert into plays (user_id, child_id, day, game_id, played_on, version) values
        ('${DAD}', '${DAD_CHILD}', 1, 'P-B-01', ((now() at time zone 'utc') + interval '2 hours 30 minutes')::date, 'full');
      alter table plays enable trigger plays_rules;
    `);
    expect(await kind('reminder')).toEqual([
      expect.objectContaining({ endpoint: device('mum'), name: 'Kavya' }),
    ]);
    expect(await kind('reminder')).toHaveLength(0);
  });

  it('sends no reminder outside the parent’s chosen half hour', async () => {
    await db.query('update push_subscriptions set last_reminder_on = null where endpoint = $1', [
      device('mum'),
    ]);
    await db.query(
      `update profiles set reminder_time = ((now() at time zone $2)::time + interval '2 hours') where id = $1`,
      [MUM, zone],
    );
    expect(await kind('reminder')).toHaveLength(0);
  });

  it('tells founders about new families, but not about test families', async () => {
    await work();
    const NEW = '00000000-0000-4000-8000-00000000a0e6';
    const TEST = '00000000-0000-4000-8000-00000000a0e7';
    await db.exec(`
      insert into auth.users (id, raw_user_meta_data) values
        ('${NEW}', '{"display_name":"Lata"}'), ('${TEST}', '{"display_name":"Testing"}');
      insert into admin_family_tags (user_id, cohort) values ('${TEST}', 'test');
    `);
    expect(await kind('new_families')).toEqual([
      expect.objectContaining({ endpoint: device('boss'), names: ['Lata'] }),
    ]);
    expect(await kind('new_families')).toHaveLength(0);
  });

  it('lets the Worker forget a phone the push service says is gone', async () => {
    await as(null, 'select push_forget($1, $2)', [TOKEN, [device('dad')]]);
    expect(await as(DAD, 'select endpoint from push_subscriptions')).toHaveLength(0);
    await expect(as(null, 'select push_forget($1, $2)', ['wrong', [device('mum')]])).rejects.toThrow(
      /Not allowed/,
    );
  });
});
