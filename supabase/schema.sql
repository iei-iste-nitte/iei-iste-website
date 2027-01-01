-- Run once in Supabase: SQL Editor > New query > Run.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  role text not null default 'member' check (role in ('member', 'admin'))
);
alter table public.profiles enable row level security;

create function public.is_admin() returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create policy "read own or admin reads all" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
-- No insert/update policies: nobody can change their own role from the website.
grant select on public.profiles to authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Include accounts created before this script.
insert into public.profiles (id, email) select id, email from auth.users where email is not null;

-- After you sign up, make yourself admin (edit the email, run this line alone):
-- update public.profiles set role = 'admin' where email = 'you@example.com';
