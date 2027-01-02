-- Safe to run more than once (after schema.sql). SQL Editor > New query > Run.
alter table public.profiles
  add column if not exists full_name text,
  add column if not exists usn text,
  add column if not exists phone text,
  add column if not exists college text,
  add column if not exists college_email text,
  add column if not exists branch text,
  add column if not exists year text,
  add column if not exists interests text,
  add column if not exists created_at timestamptz default now();
create unique index if not exists profiles_usn_unique on public.profiles (upper(usn));
create unique index if not exists profiles_phone_unique on public.profiles (phone);
create unique index if not exists profiles_college_email_unique on public.profiles (lower(college_email));

-- One person's email cannot be reused as someone else's college email.
create or replace function public.college_email_taken(check_email text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where lower(college_email) = lower(check_email));
$$;
create or replace function public.check_college_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles where id <> new.id and lower(email) = lower(new.college_email)) then
    raise unique_violation using message = 'college_email already in use';
  end if;
  return new;
end $$;
drop trigger if exists profiles_college_email on public.profiles;
create trigger profiles_college_email before update on public.profiles
  for each row execute function public.check_college_email();

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, usn, phone, college, college_email, branch, year, interests)
  on public.profiles to authenticated;
drop policy if exists "update own details" on public.profiles;
create policy "update own details" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table if not exists public.events (
  id bigint generated always as identity primary key,
  title text not null unique,
  event_date date
);
insert into public.events (title) values
  ('Technical Workshops'), ('Hackathons & Challenges'), ('Talks & Seminars')
  on conflict (title) do nothing;
create table if not exists public.event_registrations (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  event_id bigint not null references public.events on delete cascade,
  attended boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
create table if not exists public.event_suggestions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  suggestion text not null check (char_length(suggestion) between 3 and 300),
  created_at timestamptz not null default now()
);
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_suggestions enable row level security;
revoke all on public.events, public.event_registrations, public.event_suggestions from anon, authenticated;
grant select on public.events, public.event_registrations, public.event_suggestions to authenticated;
grant insert (event_id), delete on public.event_registrations to authenticated;
grant update (attended) on public.event_registrations to authenticated;
grant insert (suggestion) on public.event_suggestions to authenticated;

drop policy if exists "read events" on public.events;
create policy "read events" on public.events for select to authenticated using (true);
drop policy if exists "read regs" on public.event_registrations;
create policy "read regs" on public.event_registrations for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "join" on public.event_registrations;
create policy "join" on public.event_registrations for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "leave" on public.event_registrations;
create policy "leave" on public.event_registrations for delete to authenticated using (user_id = auth.uid() and not attended);
drop policy if exists "mark" on public.event_registrations;
create policy "mark" on public.event_registrations for update to authenticated using (public.is_admin());
drop policy if exists "read ideas" on public.event_suggestions;
create policy "read ideas" on public.event_suggestions for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "add idea" on public.event_suggestions;
create policy "add idea" on public.event_suggestions for insert to authenticated with check (user_id = auth.uid());
notify pgrst, 'reload schema';
grant select on public.events, public.event_registrations to service_role;
