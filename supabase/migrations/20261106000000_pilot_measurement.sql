-- Pilot measurement: surveys (research Doc 08 §6.1, §6.3), the go/no-go numbers
-- for hypotheses H1-H9, and an anonymous export for analysis.
-- Run once in the SQL Editor, after the earlier migrations.

-- ---------------------------------------------------------------------------
-- Surveys: one answer set per parent per survey. Answers are only ever kept for
-- parents who opted in to pilot research.
-- ---------------------------------------------------------------------------
create table public.surveys (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('baseline', 'week1', 'week2', 'endline')),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 8192),
  created_at timestamptz not null default now(),
  unique (user_id, kind)
);

alter table public.surveys enable row level security;
grant select, insert on public.surveys to authenticated;

create policy "own surveys: read" on public.surveys for select to authenticated using (user_id = auth.uid());
create policy "own surveys: add" on public.surveys for insert to authenticated with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- A parent's research choice is their latest consent row (append-only history).
-- ---------------------------------------------------------------------------
create function public.research_opted_in(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select pilot_research from public.consents where user_id = uid order by accepted_at desc, id desc limit 1),
    false
  );
$$;
revoke execute on function public.research_opted_in(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Founder dashboard. Aggregates only; never names, nicknames or Moment Notes.
-- ---------------------------------------------------------------------------
create or replace function public.pilot_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;

  with child_days as (
    select c.id, c.user_id, c.band, count(p.id)::int as days,
      bool_or(p.day = 1) as played_day1,
      coalesce(bool_or(p.day >= 15), false) as reached_week3
    from public.children c
    left join public.plays p on p.child_id = c.id
    group by c.id, c.user_id, c.band
  ),
  family_who as (
    select user_id, count(distinct who)::int as caregivers
    from public.plays where who is not null group by user_id
  ),
  latest as (
    select kind, answers from public.surveys s where public.research_opted_in(s.user_id)
  ),
  families as (select distinct user_id from public.children)
  select jsonb_build_object(
    'families', (select count(*) from public.profiles),
    'families_with_child', (select count(*) from families),
    'children_by_band', (select coalesce(jsonb_object_agg(band, n), '{}') from
      (select band, count(*) n from public.children group by band) b),
    'plays_by_day', (select coalesce(jsonb_object_agg(day, n), '{}') from
      (select day, count(*) n from public.plays group by day) d),
    'plays_by_date', (select coalesce(jsonb_object_agg(played_on, n), '{}') from
      (select played_on, count(*) n from public.plays
       where played_on > (now() at time zone 'utc')::date - 30 group by played_on) d),
    'enjoyment', (select coalesce(jsonb_object_agg(enjoyment, n), '{}') from
      (select enjoyment, count(*) n from public.plays where enjoyment is not null group by enjoyment) e),
    'level_fit', (select coalesce(jsonb_object_agg(level_fit, n), '{}') from
      (select level_fit, count(*) n from public.plays where level_fit is not null group by level_fit) l),
    'skip_reasons', (select coalesce(jsonb_object_agg(reason, n), '{}') from
      (select reason, count(*) n from public.skips group by reason) s),
    'events_7d', (select coalesce(jsonb_object_agg(name, n), '{}') from
      (select name, count(*) n from public.events
       where created_at > now() - interval '7 days' group by name) v),
    'by_band', (select coalesce(jsonb_object_agg(band, row_to_json(x)::jsonb), '{}') from (
      select band, count(*) as children,
        count(*) filter (where played_day1) as played_day1,
        count(*) filter (where reached_week3) as reached_week3,
        percentile_cont(0.5) within group (order by days) as median_days
      from child_days group by band) x),
    'metrics', jsonb_build_object(
      'children', (select count(*) from child_days),
      'plays', (select count(*) from public.plays),
      'median_days', (select percentile_cont(0.5) within group (order by days) from child_days),
      'families_played_day1', (select count(distinct user_id) from child_days where played_day1),
      'children_reached_week3', (select count(*) from child_days where reached_week3),
      'phone_down_started', (select count(*) from public.events where name = 'phone_down_started'),
      'families_second_caregiver', (select count(*) from family_who where caregivers >= 2),
      'families_with_caregiver_data', (select count(*) from family_who),
      'active_families_7d', (select count(distinct user_id) from public.plays
        where played_on > (now() at time zone 'utc')::date - 7)
    ),
    'surveys', jsonb_build_object(
      'responses', (select coalesce(jsonb_object_agg(kind, n), '{}') from
        (select kind, count(*) n from latest group by kind) r),
      'confidence_baseline', (select avg(((answers ->> 'know_play')::numeric + (answers ->> 'ideas_tired')::numeric
        + (answers ->> 'enjoy_play')::numeric) / 3) from latest where kind = 'baseline'),
      'confidence_endline', (select avg(((answers ->> 'know_play')::numeric + (answers ->> 'ideas_tired')::numeric
        + (answers ->> 'enjoy_play')::numeric) / 3) from latest where kind = 'endline'),
      'handover_days_baseline', (select avg((answers ->> 'handover_days')::numeric) from latest where kind = 'baseline'),
      'handover_days_endline', (select avg((answers ->> 'handover_days')::numeric) from latest where kind = 'endline'),
      'substitution_yes', (select count(*) from latest where kind = 'endline'
        and answers ->> 'instead_of_phone' in ('once', 'few', 'often')),
      'very_disappointed', (select count(*) from latest where kind = 'endline'
        and answers ->> 'disappointed' = 'very'),
      'nps_promoters', (select count(*) from latest where kind = 'endline' and (answers ->> 'nps')::int >= 9),
      'nps_detractors', (select count(*) from latest where kind = 'endline' and (answers ->> 'nps')::int <= 6),
      'endline_total', (select count(*) from latest where kind = 'endline')
    )
  ) into result;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Anonymous export for analysis (e.g. Van Westendorp price ranges). Only parents
-- who opted in to research; a one-way family code instead of any identity; no
-- names, emails, nicknames or Moment Notes.
-- ---------------------------------------------------------------------------
create function public.pilot_export() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  return jsonb_build_object(
    'plays', (select coalesce(jsonb_agg(row_to_json(x)), '[]') from (
      select left(md5(p.user_id::text), 10) as family, c.band, p.day, p.played_on, p.version,
        p.who, p.enjoyment, p.level_fit
      from public.plays p join public.children c on c.id = p.child_id
      where public.research_opted_in(p.user_id)
      order by 1, p.day) x),
    'surveys', (select coalesce(jsonb_agg(row_to_json(x)), '[]') from (
      select left(md5(s.user_id::text), 10) as family, s.kind, s.answers, s.created_at::date as submitted
      from public.surveys s
      where public.research_opted_in(s.user_id)
      order by 1, s.created_at) x)
  );
end;
$$;
revoke execute on function public.pilot_export() from public, anon;
grant execute on function public.pilot_export() to authenticated;
