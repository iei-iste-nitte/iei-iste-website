-- Run once after setup_members.sql (safe to run again).
alter table public.profiles add column if not exists college_email_verified text;
create table if not exists public.college_otps (
  user_id uuid primary key references public.profiles on delete cascade,
  email text not null,
  code_hash text not null,
  attempts int not null default 0,
  sent_at timestamptz not null default now()
);
alter table public.college_otps enable row level security;
revoke all on public.college_otps from anon, authenticated;
grant all on public.college_otps to service_role;
grant select, update on public.profiles to service_role;

-- The database refuses unverified college emails.
create or replace function public.require_verified() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if lower(new.college_email) is distinct from new.college_email_verified then
    raise exception 'Verify your college email first.';
  end if;
  return new;
end $$;
drop trigger if exists profiles_verified on public.profiles;
create trigger profiles_verified before update of college_email on public.profiles
  for each row execute function public.require_verified();
notify pgrst, 'reload schema';
