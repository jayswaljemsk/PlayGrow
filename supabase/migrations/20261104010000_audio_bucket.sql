-- Voice-note storage (Supabase Storage). Run once in the SQL Editor.
--
-- A public bucket: voice notes are game instructions, not personal data, so
-- anyone with the exact file URL can play them (this lets them cache offline).
-- Only MP3s up to 2 MB are accepted, and only founders upload them through the
-- Supabase dashboard (Storage → audio → Upload). The app never uploads files,
-- so no insert/update/delete policies are created for app users.
--
-- File names follow the script pack: P-B-09-hi.mp3, P-B-09-en.mp3, ML01-hi.mp3

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audio', 'audio', true, 2097152, array['audio/mpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
