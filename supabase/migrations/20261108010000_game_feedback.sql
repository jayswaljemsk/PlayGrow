-- Combined family feedback for each game, for the founders' content review
-- (research Doc 08 §7: low joy means "rewrite scripts"; §8: content ratings feed
-- the decision memo).
--
-- Anonymous and combined: counts per game, never per family or child. A game
-- played fewer than 5 times shows only its play count, so one family's answers
-- can't be read off it (the same minimum the scorecard uses). Founders and
-- families tagged Test are left out, as in every report.
create function public.pilot_game_feedback(scope text default 'all') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not allowed';
  end if;
  return (
    select coalesce(jsonb_object_agg(game_id, case when plays < 5
      then jsonb_build_object('plays', plays)
      else jsonb_build_object(
        'plays', plays, 'short', short,
        'happy', happy, 'neutral', neutral, 'sad', sad,
        'easy', easy, 'right', fit_right, 'hard', hard)
      end), '{}')
    from (
      select game_id,
        count(*)::int as plays,
        count(*) filter (where version = 'short')::int as short,
        count(*) filter (where enjoyment = 'happy')::int as happy,
        count(*) filter (where enjoyment = 'neutral')::int as neutral,
        count(*) filter (where enjoyment = 'sad')::int as sad,
        count(*) filter (where level_fit = 'easy')::int as easy,
        count(*) filter (where level_fit = 'right')::int as fit_right,
        count(*) filter (where level_fit = 'hard')::int as hard
      from public.plays
      where public.pilot_counts(user_id, scope)
      group by game_id
    ) g
  );
end;
$$;
revoke execute on function public.pilot_game_feedback(text) from public, anon;
grant execute on function public.pilot_game_feedback(text) to authenticated;
