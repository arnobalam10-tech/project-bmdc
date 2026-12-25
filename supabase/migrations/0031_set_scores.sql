-- For each set: the highest exam score any student has reached (the same for everyone, no names),
-- and whether the signed-in user has submitted it.
create or replace function public.get_set_scores()
returns table (set_id uuid, highest numeric, submitted boolean) language sql stable security definer set search_path = public as $$
  select a.set_id,
         -- students' full attempts only: a 10-question free preview would not compare with the whole set
         max(round(100.0 * a.score / nullif(a.n_questions, 0), 1))
           filter (where p.role = 'student' and a.free_limit is null
                     and not (s.hide_results and s.results_published_at is null)),
         bool_or(a.user_id = auth.uid())
    from public.attempts a
    join public.question_sets s on s.id = a.set_id
    join public.profiles p on p.id = a.user_id
   where auth.uid() is not null and s.published and s.owner_id is null
     and a.mode = 'exam' and a.submitted_at is not null
   group by a.set_id;
$$;

revoke all on function public.get_set_scores() from public, anon;
grant execute on function public.get_set_scores() to authenticated;
