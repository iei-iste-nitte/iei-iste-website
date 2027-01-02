-- Photo storage for the gallery. Photos are viewable by anyone who has their link.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "list gallery" on storage.objects;
create policy "list gallery" on storage.objects for select to authenticated using (bucket_id = 'gallery');
drop policy if exists "admin adds photos" on storage.objects;
create policy "admin adds photos" on storage.objects for insert to authenticated with check (bucket_id = 'gallery' and public.is_admin());
drop policy if exists "admin deletes photos" on storage.objects;
create policy "admin deletes photos" on storage.objects for delete to authenticated using (bucket_id = 'gallery' and public.is_admin());