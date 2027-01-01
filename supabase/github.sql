-- Run once after verification.sql (safe to run again).
alter table public.profiles add column if not exists github_username text;
create unique index if not exists profiles_github_unique on public.profiles (lower(github_username));

-- Saving a profile requires a connected GitHub account. The database fills in the
-- username itself, so nobody can type someone else's.
create or replace function public.require_github() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select identity_data ->> 'user_name' into new.github_username
    from auth.identities where user_id = new.id and provider = 'github' limit 1;
  if new.github_username is null then
    raise exception 'Connect your GitHub account first.';
  end if;
  return new;
end $$;
drop trigger if exists profiles_github on public.profiles;
create trigger profiles_github before update of full_name on public.profiles
  for each row execute function public.require_github();
notify pgrst, 'reload schema';
