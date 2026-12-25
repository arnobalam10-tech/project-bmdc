-- Profile breakdown: only Medicine is split by system; Eye, Ear, Nose and Throat
-- stand alone, other surgery is "Surgery", every other subject is one row.
-- Mirrors analysisGroup() in src/lib/analysis.ts.
CREATE OR REPLACE FUNCTION public.get_my_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); streak int := 0; d date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if uid is null then return null; end if;
  if not exists (select 1 from public.daily_activity where user_id = uid and day = d) then d := d - 1; end if;
  while exists (select 1 from public.daily_activity where user_id = uid and day = d) loop
    streak := streak + 1; d := d - 1;
  end loop;

  return jsonb_build_object(
    'streak', streak,
    'questions_done', (select count(distinct aa.question_id) from public.attempt_answers aa
                         join public.attempts a on a.id = aa.attempt_id
                        where a.user_id = uid and aa.answer is not null and (aa.checked or a.submitted_at is not null)),
    'options_correct', (select count(*) from public.attempt_answers aa join public.attempts a on a.id = aa.attempt_id
                         where a.user_id = uid and aa.is_correct),
    'options_answered', (select count(*) from public.attempt_answers aa join public.attempts a on a.id = aa.attempt_id
                          where a.user_id = uid and aa.is_correct is not null),
    'watch_seconds', (select coalesce(sum(seconds_watched),0) from public.watch_progress where user_id = uid),
    'recordings_completed', (select count(*) from public.watch_progress where user_id = uid and completed),
    'notes_viewed', (select count(*) from public.note_views where user_id = uid),
    'subjects', coalesce((
      select jsonb_agg(x order by (x->>'accuracy')::numeric) from (
        select jsonb_build_object('subject', g.name,
                 'answered', count(*),
                 'accuracy', round(100.0 * count(*) filter (where g.is_correct) / count(*), 1)) x
          from (
            select aa.is_correct,
                   case
                     when s.name = 'Medicine' then coalesce(c.name, s.name)
                     when s.name like '%Surgery%' then
                       case when c.name in ('Eye','Ear','Nose','Throat') then c.name else 'Surgery' end
                     else s.name
                   end as name
              from public.attempt_answers aa
              join public.attempts a on a.id = aa.attempt_id
              join public.questions q on q.id = aa.question_id
              join public.subjects s on s.id = q.subject_id
              left join public.chapters c on c.id = q.chapter_id
             where a.user_id = uid and aa.is_correct is not null
          ) g
         group by g.name) t), '[]'::jsonb),
    'exam_history', coalesce((
      select jsonb_agg(jsonb_build_object('at', a.submitted_at, 'title', qs.title, 'score', a.score,
                                          'max', a.n_questions, 'pct', round(100.0 * a.score / nullif(a.n_questions,0), 1))
                       order by a.submitted_at)
        from public.attempts a join public.question_sets qs on qs.id = a.set_id
       where a.user_id = uid and a.mode = 'exam' and a.submitted_at is not null and a.score is not null), '[]'::jsonb)
  );
end $function$;
