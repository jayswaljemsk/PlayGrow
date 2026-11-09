-- Phone notifications (Web Push), within the research rules (Doc 08 §4, Doc 09 §3):
-- a parent gets at most one reminder a day, at the time they chose, never after
-- 8:30 pm, and none on a day a child has already played. Founders can get alerts
-- for new families, an evening summary and a morning count of quiet families.
--
-- The Cloudflare Worker sends the messages but holds no database key: it calls
-- push_work() with its own token, whose SHA-256 is stored below. That token can
-- only read due messages and forget dead subscriptions.

-- ---------------------------------------------------------------------------
-- One row per device that agreed to notifications. Saved and removed through
-- the functions below, so a phone that changes hands moves to its new owner.
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('parent', 'founder')),
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  time_zone text not null default 'Asia/Kolkata' check (char_length(time_zone) between 1 and 64),
  created_at timestamptz not null default now(),
  -- The device's local date when each kind of message last went out, so none repeats in a day.
  last_reminder_on date,
  last_summary_on date,
  last_quiet_on date,
  unique (endpoint, purpose)
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select (id, purpose, endpoint, time_zone, created_at) on public.push_subscriptions to authenticated;
create policy "Own notification devices are visible" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

-- The Worker's token (as SHA-256) and how far it has looked for new families.
create table public.push_worker (
  id boolean primary key default true check (id),
  token_sha256 text not null check (token_sha256 ~ '^[0-9a-f]{64}$'),
  new_families_checked_at timestamptz not null default now()
);
alter table public.push_worker enable row level security;
revoke all on public.push_worker from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- For the app: turn notifications on or off for this device.
-- ---------------------------------------------------------------------------
create function public.save_push_subscription(
  purpose text, endpoint text, p256dh text, auth text, time_zone text
) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if save_push_subscription.purpose = 'founder'
    and not exists (select 1 from public.admins a where a.user_id = me) then
    raise exception 'Not allowed';
  end if;
  begin
    perform now() at time zone save_push_subscription.time_zone;
  exception when others then
    raise exception 'Unknown time zone';
  end;
  -- The same device signed in to a new account belongs to that account now.
  delete from public.push_subscriptions s
    where s.endpoint = save_push_subscription.endpoint and s.purpose = save_push_subscription.purpose;
  insert into public.push_subscriptions (user_id, purpose, endpoint, p256dh, auth, time_zone)
    values (me, save_push_subscription.purpose, save_push_subscription.endpoint,
            save_push_subscription.p256dh, save_push_subscription.auth, save_push_subscription.time_zone);
end;
$$;
revoke execute on function public.save_push_subscription(text, text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text, text) to authenticated;

create function public.forget_push_subscription(purpose text, endpoint text) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.push_subscriptions s
    where s.user_id = auth.uid()
      and s.purpose = forget_push_subscription.purpose
      and s.endpoint = forget_push_subscription.endpoint;
$$;
revoke execute on function public.forget_push_subscription(text, text) from public, anon;
grant execute on function public.forget_push_subscription(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- For the Worker, every 5 minutes: the messages due now. Each is marked as sent
-- as it is returned, so a message goes out at most once even if a run overlaps.
-- The Worker writes the words; this only decides who gets what.
-- ---------------------------------------------------------------------------
create function public.push_work(token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  -- The pilot day starts at 3 am IST, as in the play rules (src/domain/journey.ts).
  pilot_today date := ((now() at time zone 'utc') + interval '2 hours 30 minutes')::date;
  messages jsonb := '[]'::jsonb;
  joined jsonb;
  checked_at timestamptz;
  played_today int;
  quiet int;
  sub record;
begin
  select w.new_families_checked_at into checked_at from public.push_worker w
    where w.token_sha256 = encode(sha256(convert_to(coalesce(token, ''), 'UTF8')), 'hex');
  if not found then
    raise exception 'Not allowed';
  end if;

  -- Parents: one reminder at their chosen time (a 30-minute window lets a missed run
  -- catch up), never after 8:30 pm, only while a child still has days left, and not
  -- on a day a child has already played.
  for sub in
    update public.push_subscriptions s
      set last_reminder_on = (now() at time zone s.time_zone)::date
      from public.profiles p
      where s.purpose = 'parent'
        and p.id = s.user_id
        and (now() at time zone s.time_zone)::time >= p.reminder_time
        and (now() at time zone s.time_zone)::time < p.reminder_time + interval '30 minutes'
        and (now() at time zone s.time_zone)::time <= time '20:30'
        and s.last_reminder_on is distinct from (now() at time zone s.time_zone)::date
        and exists (
          select 1 from public.children c
          where c.user_id = s.user_id
            and (select count(*) from public.plays pl where pl.child_id = c.id) < 20
        )
        and not exists (
          select 1 from public.plays pl where pl.user_id = s.user_id and pl.played_on = pilot_today
        )
      returning s.endpoint, s.p256dh, s.auth, p.display_name
  loop
    messages := messages || jsonb_build_object(
      'kind', 'reminder', 'endpoint', sub.endpoint, 'p256dh', sub.p256dh, 'auth', sub.auth,
      'name', sub.display_name);
  end loop;

  -- Founders: families who joined since the last look (founders and test families left out).
  select coalesce(jsonb_agg(p.display_name order by p.created_at), '[]'::jsonb) into joined
    from public.profiles p
    where p.created_at > checked_at and p.created_at <= now() and public.pilot_counts(p.id, 'all');
  update public.push_worker set new_families_checked_at = now();
  if jsonb_array_length(joined) > 0 then
    for sub in
      select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s where s.purpose = 'founder'
    loop
      messages := messages || jsonb_build_object(
        'kind', 'new_families', 'endpoint', sub.endpoint, 'p256dh', sub.p256dh, 'auth', sub.auth,
        'names', joined);
    end loop;
  end if;

  -- Families with a child still in the pilot and no play for 3 or more pilot days
  -- (or none at all, 3 or more days after joining).
  select count(*) into quiet from (
    select c.user_id
      from public.children c
      join public.profiles p on p.id = c.user_id
      left join public.plays pl on pl.user_id = c.user_id
      where public.pilot_counts(c.user_id, 'all')
      group by c.user_id, p.created_at
      having bool_or((select count(*) from public.plays x where x.child_id = c.id) < 20)
        and coalesce(max(pl.played_on), ((p.created_at at time zone 'utc') + interval '2 hours 30 minutes')::date)
          <= pilot_today - 3
  ) q;

  -- Founders: one evening summary between 9 and 11 pm on their phone's clock.
  for sub in
    update public.push_subscriptions s
      set last_summary_on = (now() at time zone s.time_zone)::date
      where s.purpose = 'founder'
        and (now() at time zone s.time_zone)::time between time '21:00' and time '23:00'
        and s.last_summary_on is distinct from (now() at time zone s.time_zone)::date
      returning s.endpoint, s.p256dh, s.auth, s.time_zone
  loop
    select count(distinct pl.user_id) into played_today
      from public.plays pl where pl.played_on = pilot_today and public.pilot_counts(pl.user_id, 'all');
    messages := messages || jsonb_build_object(
      'kind', 'summary', 'endpoint', sub.endpoint, 'p256dh', sub.p256dh, 'auth', sub.auth,
      'played', played_today,
      'joined', (select count(*) from public.profiles p
                  where (p.created_at at time zone sub.time_zone)::date = (now() at time zone sub.time_zone)::date
                    and public.pilot_counts(p.id, 'all')),
      'quiet', quiet);
  end loop;

  -- Founders: one morning check-in between 10 am and noon, only when someone is quiet.
  for sub in
    update public.push_subscriptions s
      set last_quiet_on = (now() at time zone s.time_zone)::date
      where s.purpose = 'founder'
        and (now() at time zone s.time_zone)::time between time '10:00' and time '12:00'
        and s.last_quiet_on is distinct from (now() at time zone s.time_zone)::date
      returning s.endpoint, s.p256dh, s.auth
  loop
    if quiet > 0 then
      messages := messages || jsonb_build_object(
        'kind', 'quiet', 'endpoint', sub.endpoint, 'p256dh', sub.p256dh, 'auth', sub.auth, 'quiet', quiet);
    end if;
  end loop;

  return messages;
end;
$$;
revoke execute on function public.push_work(text) from public, authenticated;
grant execute on function public.push_work(text) to anon;

-- For the Worker: a push service said these devices are gone for good.
create function public.push_forget(token text, endpoints text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.push_worker w
    where w.token_sha256 = encode(sha256(convert_to(coalesce(token, ''), 'UTF8')), 'hex')
  ) then
    raise exception 'Not allowed';
  end if;
  delete from public.push_subscriptions s where s.endpoint = any (endpoints);
end;
$$;
revoke execute on function public.push_forget(text, text[]) from public, authenticated;
grant execute on function public.push_forget(text, text[]) to anon;
