-- Staff: student accounts flagged app_metadata.admin_label may add recordings and notes, nothing else.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from auth.users where id = auth.uid() and raw_app_meta_data->>'admin_label' = 'true');
$$;
create policy "recordings: staff insert" on public.recordings for insert to authenticated with check (public.is_staff());
create policy "notes: staff insert" on public.notes for insert to authenticated with check (public.is_staff());
create policy "notes bucket: staff insert" on storage.objects for insert to authenticated with check (bucket_id = 'notes' and public.is_staff());
