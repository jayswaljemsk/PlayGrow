-- Founder portal: support views of each family, tags that keep test accounts out
-- of the results, and a log of what founders do (research Doc 09: "access logging
-- for admin actions").
--
-- What a founder can see of a family: parent name, email, WhatsApp number, sign-in
-- status, and each child's nickname, age group and days played. Never Moment Notes,
-- survey answers, per-child feedback or birth dates. Everything goes through the
-- functions below, which check the caller; the tables themselves are closed.

-- ---------------------------------------------------------------------------
-- Founder accounts by email: promoted once that address is confirmed, so nobody
-- can claim one by signing up with an email they don't control.
-- ---------------------------------------------------------------------------
create table public.admin_invites (
  email text primary key check (email = lower(email))
);
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from public, anon, authenticated;

insert into public.admin_invites (email) values ('playgrow.support@gmail.com');

create function public.promote_invited_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null
     and exists (select 1 from public.admin_invites where email = lower(new.email)) then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.promote_invited_admin() from public, anon, authenticated;

create trigger on_auth_user_admin_invite
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.promote_invited_admin();

-- The account may already exist.
insert into public.admins (user_id)
  select u.id from auth.users u
  join public.admin_invites i on i.email = lower(u.email)
  where u.email_confirmed_at is not null
  on conflict do nothing;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Tags: which families count in the results.
-- ---------------------------------------------------------------------------
create table public.admin_family_tags (
  user_id uuid primary key references auth.users (id) on delete cascade,
  cohort text not null check (cohort in ('recruited', 'test')),
  updated_at timestamptz not null default now()
);
alter table public.admin_family_tags enable row level security;
revoke all on public.admin_family_tags from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- What founders did. Kept when a family leaves, without pointing at them.
-- ---------------------------------------------------------------------------
create table public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  action text not null check (action in (
    'viewed_families', 'whatsapp_opened', 'confirmation_email_sent', 'password_email_sent', 'cohort_changed'
  )),
  family_id uuid references auth.users (id) on delete set null,
  detail text check (char_length(detail) <= 40),
  created_at timestamptz not null default now()
);
create index admin_log_family_idx on public.admin_log (family_id, created_at desc);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Every family, for support. Opening this list is logged, at most every 30 minutes.
-- ---------------------------------------------------------------------------
create function public.admin_families() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;

  if not exists (
    select 1 from public.admin_log
    where admin_id = auth.uid() and action = 'viewed_families' and created_at > now() - interval '30 minutes'
  ) then
    insert into public.admin_log (admin_id, action) values (auth.uid(), 'viewed_families');
  end if;

  select coalesce(jsonb_agg(row_to_json(f) order by f.joined_at desc), '[]') into result
  from (
    select
      u.id,
      coalesce(p.display_name, 'Parent') as name,
      u.email,
      p.phone,
      coalesce(p.language, 'hi') as language,
      left(coalesce(p.reminder_time, '18:30')::text, 5) as reminder_time,
      u.created_at as joined_at,
      u.email_confirmed_at is not null as email_confirmed,
      u.last_sign_in_at,
      coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb) as sign_in_methods,
      exists (select 1 from public.consents c where c.user_id = u.id) as consented,
      public.research_opted_in(u.id) as research,
      exists (select 1 from public.admins a where a.user_id = u.id) as is_admin,
      coalesce((select t.cohort from public.admin_family_tags t where t.user_id = u.id), 'unsorted') as cohort,
      contact.created_at as last_contact_at,
      contact.detail as last_contact_kind,
      (
        select coalesce(jsonb_agg(row_to_json(k) order by k.added_on, k.id), '[]')
        from (
          select c.id, c.nickname, c.band, c.created_at::date as added_on,
            count(pl.id)::int as days_done, max(pl.played_on) as last_played_on
          from public.children c
          left join public.plays pl on pl.child_id = c.id
          where c.user_id = u.id
          group by c.id
        ) k
      ) as children
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join lateral (
      select l.created_at, l.detail from public.admin_log l
      where l.family_id = u.id and l.action = 'whatsapp_opened'
      order by l.created_at desc limit 1
    ) contact on true
  ) f;

  return result;
end;
$$;
revoke execute on function public.admin_families() from public, anon;
grant execute on function public.admin_families() to authenticated;

create function public.admin_set_cohort(family uuid, new_cohort text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  if new_cohort = 'unsorted' then
    delete from public.admin_family_tags where user_id = family;
  else
    insert into public.admin_family_tags (user_id, cohort) values (family, new_cohort)
      on conflict (user_id) do update set cohort = excluded.cohort, updated_at = now();
  end if;
  insert into public.admin_log (admin_id, action, family_id, detail)
    values (auth.uid(), 'cohort_changed', family, new_cohort);
end;
$$;
revoke execute on function public.admin_set_cohort(uuid, text) from public, anon;
grant execute on function public.admin_set_cohort(uuid, text) to authenticated;

-- Records what the browser did on a founder's behalf. WhatsApp means "opened with
-- this message": only the founder can see whether it was then sent.
create function public.admin_record(family uuid, what text, kind text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  if what not in ('whatsapp_opened', 'confirmation_email_sent', 'password_email_sent') then
    raise exception 'Unknown action';
  end if;
  insert into public.admin_log (admin_id, action, family_id, detail)
    values (auth.uid(), what, family, kind);
end;
$$;
revoke execute on function public.admin_record(uuid, text, text) from public, anon;
grant execute on function public.admin_record(uuid, text, text) to authenticated;

create function public.admin_activity() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  return (
    select coalesce(jsonb_agg(row_to_json(x) order by x.at desc), '[]')
    from (
      select l.created_at as at, a.email as admin_email, l.action, p.display_name as family_name, l.detail
      from public.admin_log l
      left join auth.users a on a.id = l.admin_id
      left join public.profiles p on p.id = l.family_id
      order by l.created_at desc
      limit 200
    ) x
  );
end;
$$;
revoke execute on function public.admin_activity() from public, anon;
grant execute on function public.admin_activity() to authenticated;

-- ---------------------------------------------------------------------------
-- Results leave out founders and families tagged as tests. 'recruited' narrows them
-- further, to the families you actually screened.
-- ---------------------------------------------------------------------------
create function public.pilot_counts(uid uuid, scope text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.admins a where a.user_id = uid)
    and case scope
      when 'recruited' then exists (
        select 1 from public.admin_family_tags t where t.user_id = uid and t.cohort = 'recruited'
      )
      else not exists (
        select 1 from public.admin_family_tags t where t.user_id = uid and t.cohort = 'test'
      )
    end;
$$;
revoke execute on function public.pilot_counts(uuid, text) from public, anon, authenticated;

drop function public.pilot_summary();
create function public.pilot_summary(scope text default 'all') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;

  with counted as (
    select id as user_id from public.profiles where public.pilot_counts(id, scope)
  ),
  kids as (select * from public.children where user_id in (select user_id from counted)),
  played as (select * from public.plays where user_id in (select user_id from counted)),
  child_days as (
    select c.id, c.user_id, c.band, count(p.id)::int as days,
      bool_or(p.day = 1) as played_day1,
      coalesce(bool_or(p.day >= 15), false) as reached_week3
    from kids c
    left join played p on p.child_id = c.id
    group by c.id, c.user_id, c.band
  ),
  family_who as (
    select user_id, count(distinct who)::int as caregivers
    from played where who is not null group by user_id
  ),
  latest as (
    select kind, answers from public.surveys s
    where public.research_opted_in(s.user_id) and s.user_id in (select user_id from counted)
  ),
  families as (select distinct user_id from kids)
  select jsonb_build_object(
    'families', (select count(*) from counted),
    'families_with_child', (select count(*) from families),
    'children_by_band', (select coalesce(jsonb_object_agg(band, n), '{}') from
      (select band, count(*) n from kids group by band) b),
    'plays_by_day', (select coalesce(jsonb_object_agg(day, n), '{}') from
      (select day, count(*) n from played group by day) d),
    'plays_by_date', (select coalesce(jsonb_object_agg(played_on, n), '{}') from
      (select played_on, count(*) n from played
       where played_on > (now() at time zone 'utc')::date - 30 group by played_on) d),
    'enjoyment', (select coalesce(jsonb_object_agg(enjoyment, n), '{}') from
      (select enjoyment, count(*) n from played where enjoyment is not null group by enjoyment) e),
    'level_fit', (select coalesce(jsonb_object_agg(level_fit, n), '{}') from
      (select level_fit, count(*) n from played where level_fit is not null group by level_fit) l),
    'skip_reasons', (select coalesce(jsonb_object_agg(reason, n), '{}') from
      (select reason, count(*) n from public.skips
       where user_id in (select user_id from counted) group by reason) s),
    'events_7d', (select coalesce(jsonb_object_agg(name, n), '{}') from
      (select name, count(*) n from public.events
       where created_at > now() - interval '7 days' and user_id in (select user_id from counted)
       group by name) v),
    'by_band', (select coalesce(jsonb_object_agg(band, row_to_json(x)::jsonb), '{}') from (
      select band, count(*) as children,
        count(*) filter (where played_day1) as played_day1,
        count(*) filter (where reached_week3) as reached_week3,
        percentile_cont(0.5) within group (order by days) as median_days
      from child_days group by band) x),
    'metrics', jsonb_build_object(
      'children', (select count(*) from child_days),
      'plays', (select count(*) from played),
      'median_days', (select percentile_cont(0.5) within group (order by days) from child_days),
      'families_played_day1', (select count(distinct user_id) from child_days where played_day1),
      'children_reached_week3', (select count(*) from child_days where reached_week3),
      'phone_down_started', (select count(*) from public.events
        where name = 'phone_down_started' and user_id in (select user_id from counted)),
      'families_second_caregiver', (select count(*) from family_who where caregivers >= 2),
      'families_with_caregiver_data', (select count(*) from family_who),
      'active_families_7d', (select count(distinct user_id) from played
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
revoke execute on function public.pilot_summary(text) from public, anon;
grant execute on function public.pilot_summary(text) to authenticated;

drop function public.pilot_export();
create function public.pilot_export(scope text default 'all') returns jsonb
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
      where public.research_opted_in(p.user_id) and public.pilot_counts(p.user_id, scope)
      order by 1, p.day) x),
    'surveys', (select coalesce(jsonb_agg(row_to_json(x)), '[]') from (
      select left(md5(s.user_id::text), 10) as family, s.kind, s.answers, s.created_at::date as submitted
      from public.surveys s
      where public.research_opted_in(s.user_id) and public.pilot_counts(s.user_id, scope)
      order by 1, s.created_at) x)
  );
end;
$$;
revoke execute on function public.pilot_export(text) from public, anon;
grant execute on function public.pilot_export(text) to authenticated;
