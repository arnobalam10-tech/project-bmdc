-- Exam time is one minute per question for every set except custom mocks,
-- where the student picks the time.

update public.question_sets s
   set duration_min = i.n
  from (select set_id, count(*)::int n from public.question_set_items group by set_id) i
 where i.set_id = s.id and s.kind <> 'custom' and s.duration_min <> i.n;

-- keep it that way when questions are added to or removed from a set
create or replace function public.sync_set_duration()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  update public.question_sets s
     set duration_min = i.n
    from (select set_id, count(*)::int n from public.question_set_items
           where set_id in (select set_id from changed) group by set_id) i
   where i.set_id = s.id and s.kind <> 'custom' and s.duration_min <> i.n;
  return null;
end $$;

revoke execute on function public.sync_set_duration() from public, anon, authenticated;

drop trigger if exists set_duration_on_insert on public.question_set_items;
create trigger set_duration_on_insert after insert on public.question_set_items
  referencing new table as changed for each statement execute function public.sync_set_duration();

drop trigger if exists set_duration_on_delete on public.question_set_items;
create trigger set_duration_on_delete after delete on public.question_set_items
  referencing old table as changed for each statement execute function public.sync_set_duration();
