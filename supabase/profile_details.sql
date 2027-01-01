-- Run once in Supabase: SQL Editor > New query > Run.
alter table public.profiles
  add column full_name text check (char_length(full_name) between 2 and 80),
  add column usn text unique check (usn ~ '^[A-Z0-9]{8,15}$'),
  add column phone text check (phone ~ '^[6-9][0-9]{9}$'),
  add column college text check (char_length(college) <= 120),
  add column college_email text check (char_length(college_email) <= 120),
  add column branch text check (char_length(branch) <= 60),
  add column year text check (year in ('1st', '2nd', '3rd', '4th')),
  add column interests text check (char_length(interests) <= 300);

-- Users may edit their own details, but never their role or login email.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, usn, phone, college, college_email, branch, year, interests)
  on public.profiles to authenticated;
create policy "update own details" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
