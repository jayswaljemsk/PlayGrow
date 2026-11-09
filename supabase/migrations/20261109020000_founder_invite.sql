-- A new founder (8 Nov 2026). She becomes a founder when her email is confirmed,
-- or straight away if her account already exists and is confirmed. Founders are
-- left out of every pilot result automatically (pilot_counts).
insert into public.admin_invites (email) values ('shivani.satyanshi2000@gmail.com') on conflict do nothing;

insert into public.admins (user_id)
  select u.id from auth.users u
  where lower(u.email) = 'shivani.satyanshi2000@gmail.com' and u.email_confirmed_at is not null
  on conflict do nothing;
