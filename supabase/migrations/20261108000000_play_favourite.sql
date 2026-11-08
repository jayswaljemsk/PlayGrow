-- Parents can mark or unmark a played game as a favourite with the heart on the
-- game page. Empty means "not chosen yet": the game is a favourite if it was rated
-- "Loved it". Like the rest of the 3-tap feedback, only the family itself can see it.
alter table public.plays add column favourite boolean;

-- Parents may change only this column and their feedback, never the day or game.
grant update (favourite) on public.plays to authenticated;
