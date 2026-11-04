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
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    -- Supabase grants table privileges to these roles by default; RLS does the rest.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
  `);
  const sql = readFileSync(join(import.meta.dirname, 'migrations', '20261104000000_init.sql'), 'utf8');
  await db.exec(sql);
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

  it('keeps the founder summary for admins only', async () => {
    await expect(as(A, 'select pilot_summary()')).rejects.toThrow(/Not allowed/);
    await db.exec(`insert into admins (user_id) values ('${B}')`);
    const [row] = await as<{ pilot_summary: { families: number } }>(B, 'select pilot_summary()');
    expect(row?.pilot_summary.families).toBe(2);
  });

  it('rejects unknown analytics events', async () => {
    await as(A, `insert into events (user_id, name) values ($1, 'audio_played')`, [A]);
    await expect(
      as(A, `insert into events (user_id, name) values ($1, 'child_location')`, [A]),
    ).rejects.toThrow();
    // Parents can write events but never read them back (no read policy → no rows).
    expect(await as(A, 'select * from events')).toEqual([]);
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
