-- Parents who join with Google have no sign-up form, so the greeting uses the
-- first word of the name Google shares. Only that word reaches the profile.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(
    nullif(btrim(left(new.raw_user_meta_data ->> 'display_name', 60)), ''),
    nullif(left(split_part(btrim(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )), ' ', 1), 60), ''),
    'Parent'
  ));
  return new;
end;
$$;
