-- Run once in Supabase > SQL Editor (safe to run again). Needs the other SQL files first.
create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select, delete on public.announcements to authenticated;
grant insert (title, message) on public.announcements to authenticated;
drop policy if exists "read announcements" on public.announcements;
create policy "read announcements" on public.announcements for select to authenticated using (true);
drop policy if exists "admin adds announcements" on public.announcements;
create policy "admin adds announcements" on public.announcements for insert to authenticated with check (public.is_admin());
drop policy if exists "admin deletes announcements" on public.announcements;
create policy "admin deletes announcements" on public.announcements for delete to authenticated using (public.is_admin());
notify pgrst, 'reload schema';