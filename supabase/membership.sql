-- Run once after admin.sql (safe to run again). SQL Editor > New query > Run.
-- Every new account starts as a non-member. Only the admin can change these two columns.
alter table public.profiles
  add column if not exists membership text not null default 'non-member' check (membership in ('member', 'non-member')),
  add column if not exists disabled boolean not null default false;
alter table public.events add column if not exists fee int not null default 0 check (fee >= 0);
alter table public.event_registrations add column if not exists paid boolean not null default false;

create or replace function public.is_active() returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not disabled);
$$;

grant insert (fee), update (fee) on public.events to authenticated;
grant update (paid) on public.event_registrations to authenticated;
drop policy if exists "admin edits events" on public.events;
create policy "admin edits events" on public.events for update to authenticated using (public.is_admin());
drop policy if exists "join" on public.event_registrations;
create policy "join" on public.event_registrations for insert to authenticated with check (user_id = auth.uid() and public.is_active());
drop policy if exists "leave" on public.event_registrations;
create policy "leave" on public.event_registrations for delete to authenticated
  using (user_id = auth.uid() and not attended and not paid and public.is_active());
drop policy if exists "add idea" on public.event_suggestions;
create policy "add idea" on public.event_suggestions for insert to authenticated with check (user_id = auth.uid() and public.is_active());
notify pgrst, 'reload schema';
