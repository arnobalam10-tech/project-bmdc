-- Progress per set: how many of its questions this student has got right (all statements),
-- counted the same way as get_mcq_progress().
create or replace function public.get_set_progress()
returns table (set_id uuid, done int) language sql stable security definer set search_path = public as $$
  -- a mock whose answers aren't out yet must not show how many were right
  with hidden as (
    select i.question_id from public.question_sets s join public.question_set_items i on i.set_id = s.id
     where s.hide_results and s.results_published_at is null
  )
  select i.set_id, count(*)::int
    from public.question_sets s
    join public.question_set_items i on i.set_id = s.id
    join public.mastered_questions m on m.question_id = i.question_id and m.user_id = auth.uid()
   where s.published and s.owner_id is null
     and i.question_id not in (select question_id from hidden)
   group by i.set_id;
$$;

revoke all on function public.get_set_progress() from public, anon;
grant execute on function public.get_set_progress() to authenticated;
