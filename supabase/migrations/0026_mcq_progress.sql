-- Progress on the MCQ page: a question is "done" once a student has got all its statements right, in
-- practice, in an exam or in My mistakes. It stays done even if they get it wrong later.

create table if not exists public.mastered_questions (
  user_id uuid not null references public.profiles on delete cascade,
  question_id uuid not null references public.questions on delete cascade,
  first_correct_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
-- written and read only through the security definer functions below
alter table public.mastered_questions enable row level security;

create or replace function public.log_mastered_answer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.attempt_answers
       where attempt_id = new.attempt_id and question_id = new.question_id and is_correct)
     = (select count(*) from public.question_options where question_id = new.question_id) then
    insert into public.mastered_questions (user_id, question_id)
    select a.user_id, new.question_id from public.attempts a where a.id = new.attempt_id
    on conflict do nothing;
  end if;
  return null;
end $$;

create trigger attempt_answers_log_mastered_ins
  after insert on public.attempt_answers
  for each row when (new.is_correct is true)
  execute function public.log_mastered_answer();
create trigger attempt_answers_log_mastered_upd
  after update of is_correct on public.attempt_answers
  for each row when (new.is_correct is true and old.is_correct is distinct from true)
  execute function public.log_mastered_answer();

create or replace function public.log_mastered_mistake()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.mastered_questions (user_id, question_id) values (new.user_id, new.question_id)
  on conflict do nothing;
  return null;
end $$;

create trigger mistakes_log_mastered
  after update of resolved_at on public.mistakes
  for each row when (new.resolved_at is not null)
  execute function public.log_mastered_mistake();

-- per section: how many questions there are and how many this student has done
create or replace function public.get_mcq_progress()
returns table (kind text, total int, done int) language sql stable security definer set search_path = public as $$
  -- a mock whose answers aren't out yet must not show how many were right
  with hidden as (
    select i.question_id from public.question_sets s join public.question_set_items i on i.set_id = s.id
     where s.hide_results and s.results_published_at is null
  )
  select s.kind, count(*)::int, count(m.question_id) filter (where i.question_id not in (select question_id from hidden))::int
    from public.question_sets s
    join public.question_set_items i on i.set_id = s.id
    left join public.mastered_questions m on m.question_id = i.question_id and m.user_id = auth.uid()
   where auth.uid() is not null and s.published and s.owner_id is null
     and (s.opens_at is null or s.opens_at <= now())
   group by s.kind;
$$;

revoke all on function public.log_mastered_answer() from public, anon, authenticated;
revoke all on function public.log_mastered_mistake() from public, anon, authenticated;
revoke all on function public.get_mcq_progress() from public, anon;
grant execute on function public.get_mcq_progress() to authenticated;

-- everything students have already got right
insert into public.mastered_questions (user_id, question_id, first_correct_at)
select a.user_id, aa.question_id, min(coalesce(a.submitted_at, a.started_at))
  from public.attempt_answers aa join public.attempts a on a.id = aa.attempt_id
 where aa.is_correct and (aa.checked or a.submitted_at is not null)
 group by a.user_id, aa.question_id, aa.attempt_id
having count(*) = (select count(*) from public.question_options o where o.question_id = aa.question_id)
on conflict do nothing;
insert into public.mastered_questions (user_id, question_id, first_correct_at)
select user_id, question_id, resolved_at from public.mistakes where resolved_at is not null
on conflict do nothing;
