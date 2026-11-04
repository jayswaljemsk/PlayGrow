-- PlayGrow pilot schema.
-- Principles (research Doc 09): collect the minimum, one family can never see
-- another's data, rules are enforced in the database (not only in the app),
-- no child-level behavioural profiling, and a parent can delete everything.
--
-- Apply with the Supabase CLI (`supabase db push`) or paste into the SQL editor.

-- ---------------------------------------------------------------------------
-- Lock down defaults: signed-out visitors get nothing.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- ---------------------------------------------------------------------------
-- Parent profile (one row per account)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  language text not null default 'hi' check (language in ('hi', 'en')),
  reminder_time time not null default '18:30',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Consent records: append-only proof of what the parent agreed to and when.
-- Note: this records a parent's declaration. It is NOT the "verifiable
-- parental consent" method DPDP Rule 10 contemplates; choose that with counsel.
-- ---------------------------------------------------------------------------
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  policy_version text not null check (char_length(policy_version) <= 20),
  is_adult boolean not null check (is_adult),
  is_parent_or_guardian boolean not null check (is_parent_or_guardian),
  pilot_research boolean not null,
  accepted_at timestamptz not null default now()
);
create index consents_user_idx on public.consents (user_id);

-- ---------------------------------------------------------------------------
-- Children: nickname + birth month/year only (no full name, no photos).
-- ---------------------------------------------------------------------------
create table public.children (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 30),
  birth_year smallint not null check (birth_year between 2015 and 2040),
  birth_month smallint not null check (birth_month between 1 and 12),
  band text not null check (band in ('A', 'B', 'C', 'D')),
  created_at timestamptz not null default now()
);
create index children_user_idx on public.children (user_id);

-- ---------------------------------------------------------------------------
-- Plays: one row per completed pilot day per child, plus the 3-tap feedback.
-- ---------------------------------------------------------------------------
create table public.plays (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  day smallint not null check (day between 1 and 20),
  game_id text not null check (game_id ~ '^P-[A-D]-[0-9]{2}$'),
  played_on date not null,
  version text not null check (version in ('full', 'short')),
  who text check (who in ('mummy', 'papa', 'grandparent', 'sibling', 'other')),
  enjoyment text check (enjoyment in ('happy', 'neutral', 'sad')),
  level_fit text check (level_fit in ('easy', 'right', 'hard')),
  note text check (char_length(note) <= 280),
  created_at timestamptz not null default now(),
  unique (child_id, day)
);
create index plays_user_idx on public.plays (user_id);

-- "Not today" answers, so the pilot learns why a day was missed.
create table public.skips (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  skipped_on date not null,
  reason text not null check (reason in ('no_time', 'not_interested', 'missing_items', 'forgot', 'other')),
  created_at timestamptz not null default now(),
  unique (child_id, skipped_on)
);

-- Privacy-safe product events (Doc 08 §6.4). Parent-level only.
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (name in (
    'onboarding_completed', 'game_viewed', 'audio_played', 'phone_down_started',
    'phone_down_completed', 'play_logged', 'feedback_submitted', 'busy_sos_opened',
    'calm_corner_opened', 'share_card_sent', 'reminder_opened', 'level_changed'
  )),
  props jsonb not null default '{}' check (pg_column_size(props) < 512),
  created_at timestamptz not null default now()
);
create index events_name_time_idx on public.events (name, created_at);

-- Founders who can see aggregate pilot numbers. Add rows by hand in the SQL editor.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.children enable row level security;
alter table public.plays enable row level security;
alter table public.skips enable row level security;
alter table public.events enable row level security;
alter table public.admins enable row level security;

create function public.has_consented() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.consents where user_id = auth.uid());
$$;

create function public.owns_child(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.children where id = cid and user_id = auth.uid());
$$;

create policy "own profile: read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "own consents: read" on public.consents for select to authenticated using (user_id = auth.uid());
create policy "own consents: add" on public.consents for insert to authenticated with check (user_id = auth.uid());

create policy "own children: read" on public.children for select to authenticated using (user_id = auth.uid());
create policy "own children: add after consent" on public.children for insert to authenticated
  with check (user_id = auth.uid() and public.has_consented());
create policy "own children: update" on public.children for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own children: delete" on public.children for delete to authenticated using (user_id = auth.uid());

create policy "own plays: read" on public.plays for select to authenticated using (user_id = auth.uid());
create policy "own plays: add" on public.plays for insert to authenticated
  with check (user_id = auth.uid() and public.owns_child(child_id));
create policy "own plays: update feedback" on public.plays for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own skips: read" on public.skips for select to authenticated using (user_id = auth.uid());
create policy "own skips: add" on public.skips for insert to authenticated
  with check (user_id = auth.uid() and public.owns_child(child_id));

create policy "own events: add" on public.events for insert to authenticated with check (user_id = auth.uid());

-- Explicit privileges. Works whether or not the project "automatically exposes
-- new tables": first remove everything, then grant exactly what the app uses.
-- Row-level security (above) then limits each grant to the family's own rows.
-- Column-level limits: parents may only edit feedback on a play, and may only
-- rename a child (changing birth date/band goes through a fresh profile).
grant usage on schema public to authenticated;
revoke all on public.profiles, public.consents, public.children, public.plays,
  public.skips, public.events, public.admins from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, language, reminder_time, updated_at) on public.profiles to authenticated;
grant select, insert on public.consents to authenticated;
grant select, insert, delete on public.children to authenticated;
grant update (nickname) on public.children to authenticated;
grant select, insert on public.plays to authenticated;
grant update (who, enjoyment, level_fit, note) on public.plays to authenticated;
grant select, insert on public.skips to authenticated;
grant insert on public.events to authenticated;
-- public.admins: no direct access at all; only pilot_summary() reads it.

-- ---------------------------------------------------------------------------
-- Pilot rules enforced in the database (the app enforces them too).
-- 1. Days are played in order: day N needs day N-1.
-- 2. At most one new day per child per local calendar day.
-- 3. The local date must be close to the server's date (time zones only).
-- 4. The game must match the child's band and the day.
-- ---------------------------------------------------------------------------
create function public.check_play() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  child_band text;
  done smallint;
begin
  select band into child_band from public.children where id = new.child_id;
  if new.game_id <> format('P-%s-%s', child_band, lpad(new.day::text, 2, '0')) then
    raise exception 'Game % does not match band % day %', new.game_id, child_band, new.day;
  end if;
  if new.played_on not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    raise exception 'Play date is out of range';
  end if;
  select count(*) into done from public.plays where child_id = new.child_id;
  if new.day <> done + 1 then
    raise exception 'Day % is locked; next day is %', new.day, done + 1;
  end if;
  if exists (select 1 from public.plays where child_id = new.child_id and played_on = new.played_on) then
    raise exception 'Today''s new game is already done. Come back tomorrow!';
  end if;
  return new;
end;
$$;
create trigger plays_rules before insert on public.plays for each row execute function public.check_play();

-- ---------------------------------------------------------------------------
-- New account → empty profile row (name comes from sign-up metadata).
-- Consent is NOT assumed here; the app records it explicitly.
-- ---------------------------------------------------------------------------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(btrim(left(new.raw_user_meta_data ->> 'display_name', 60)), ''), 'Parent'));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Delete my account: removes the login and, by cascade, every row above.
-- ---------------------------------------------------------------------------
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Founder dashboard: aggregate numbers only, never individual children.
-- ---------------------------------------------------------------------------
create function public.pilot_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  return jsonb_build_object(
    'families', (select count(*) from public.profiles),
    'children_by_band', (select coalesce(jsonb_object_agg(band, n), '{}') from
      (select band, count(*) n from public.children group by band) b),
    'plays_by_day', (select coalesce(jsonb_object_agg(day, n), '{}') from
      (select day, count(*) n from public.plays group by day) d),
    'enjoyment', (select coalesce(jsonb_object_agg(enjoyment, n), '{}') from
      (select enjoyment, count(*) n from public.plays where enjoyment is not null group by enjoyment) e),
    'level_fit', (select coalesce(jsonb_object_agg(level_fit, n), '{}') from
      (select level_fit, count(*) n from public.plays where level_fit is not null group by level_fit) l),
    'skip_reasons', (select coalesce(jsonb_object_agg(reason, n), '{}') from
      (select reason, count(*) n from public.skips group by reason) s),
    'events_7d', (select coalesce(jsonb_object_agg(name, n), '{}') from
      (select name, count(*) n from public.events where created_at > now() - interval '7 days' group by name) v)
  );
end;
$$;
revoke execute on function public.pilot_summary() from public, anon;
grant execute on function public.pilot_summary() to authenticated;

revoke execute on function public.has_consented() from public, anon;
revoke execute on function public.owns_child(uuid) from public, anon;
grant execute on function public.has_consented() to authenticated;
grant execute on function public.owns_child(uuid) to authenticated;
