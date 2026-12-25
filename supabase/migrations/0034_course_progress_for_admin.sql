-- Admins can read any student's course progress; everyone else only their own.
drop function if exists public.get_course_progress();

create or replace function public.get_course_progress(p_user uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with who as (
    select case
             when p_user is null or p_user = auth.uid() then auth.uid()
             when public.is_admin() then p_user
           end as id
  ), course_q as (
    select distinct i.question_id from public.question_sets s join public.question_set_items i on i.set_id = s.id
     where s.published and s.owner_id is null and (s.opens_at is null or s.opens_at <= now())
  ), answers as (
    select aa.question_id, aa.answer, aa.is_correct, aa.checked, a.submitted_at
      from public.attempt_answers aa join public.attempts a on a.id = aa.attempt_id
     where a.user_id = (select id from who)
  ), done_q as (
    select distinct question_id from answers where answer is not null and (checked or submitted_at is not null)
  ), video as (
    -- rewatching a class never counts for more than its length
    select r.duration_sec, least(coalesce(w.seconds_watched, 0), r.duration_sec) watched, coalesce(w.completed, false) completed
      from public.recordings r
      left join public.watch_progress w on w.recording_id = r.id and w.user_id = (select id from who)
     where r.published
  )
  select case when (select id from who) is null then null else jsonb_build_object(
    'video_total_sec', (select coalesce(sum(duration_sec), 0) from video),
    'video_watched_sec', (select coalesce(sum(watched), 0) from video),
    'classes_total', (select count(*) from video),
    'classes_completed', (select count(*) from video where completed),
    'mcq_total', (select count(*) from course_q),
    'mcq_done', (select count(*) from course_q join done_q using (question_id)),
    'options_correct', (select count(*) from answers where is_correct),
    'options_answered', (select count(*) from answers where is_correct is not null)
  ) end;
$$;

revoke all on function public.get_course_progress(uuid) from public, anon;
grant execute on function public.get_course_progress(uuid) to authenticated;
