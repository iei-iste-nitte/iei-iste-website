-- Run once after the other SQL files (safe to run again). SQL Editor > New query > Run.

-- Which of these details already belong to another account?
create or replace function public.taken_details(p_usn text, p_phone text, p_college_email text, p_me uuid default auth.uid())
returns text[] language sql security definer set search_path = '' as $$
  select array_remove(array[
    case when exists (select 1 from public.profiles where id <> p_me and upper(usn) = upper(p_usn)) then 'usn' end,
    case when exists (select 1 from public.profiles where id <> p_me and phone = p_phone) then 'phone' end,
    case when exists (select 1 from public.profiles where id <> p_me and lower(p_college_email) in
      (lower(college_email), lower(college_email_verified), lower(email))) then 'college_email' end
  ], null);
$$;
grant execute on function public.taken_details(text, text, text, uuid) to authenticated, service_role;

-- Only admins can add or delete events and delete suggestions.
grant insert (title, event_date), delete on public.events to authenticated;
grant delete on public.event_suggestions to authenticated;
drop policy if exists "admin adds events" on public.events;
create policy "admin adds events" on public.events for insert to authenticated with check (public.is_admin());
drop policy if exists "admin deletes events" on public.events;
create policy "admin deletes events" on public.events for delete to authenticated using (public.is_admin());
drop policy if exists "admin deletes ideas" on public.event_suggestions;
create policy "admin deletes ideas" on public.event_suggestions for delete to authenticated using (public.is_admin());
notify pgrst, 'reload schema';

-- MAKE THE ADMIN ACCOUNT (a separate email that is not a member):
-- 1. Supabase > Authentication > Users > Add user > Create new user, tick "Auto Confirm User".
-- 2. Run this line alone with that email:
-- update public.profiles set role = 'admin' where email = 'admin@example.com';
