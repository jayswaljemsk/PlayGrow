-- A parent's optional WhatsApp number, for reminders and support. It lives on the
-- profile, not on the login: Supabase's own phone field is for SMS sign-in, which
-- needs a paid SMS provider. It stays out of the anonymous pilot export and is
-- removed with the account, because both work from named columns and the cascade.
alter table public.profiles
  add column phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');

grant update (phone) on public.profiles to authenticated;
