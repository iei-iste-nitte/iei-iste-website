-- Lets the reset page check whether an email is registered. Returns only true or false.
create or replace function public.email_exists(check_email text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where lower(email) = lower(check_email));
$$;
grant execute on function public.email_exists(text) to anon, authenticated;
