-- "Build your own mock": a student picks how many questions from each topic, the time, and whether
-- wrong answers lose marks. Each test is a private question set of kind 'custom' owned by that student.

alter table public.question_sets
  add column if not exists owner_id uuid references public.profiles on delete cascade,
  add column if not exists negative_marking boolean not null default true;

alter table public.question_sets drop constraint question_sets_kind_check;
alter table public.question_sets
  add constraint question_sets_kind_check check (kind in ('pyq','model','topic','custom'));

create index if not exists question_sets_owner_idx on public.question_sets (owner_id) where owner_id is not null;

-- a custom set is visible only to its owner (and admins)
drop policy "qs: signed-in read" on public.question_sets;
create policy "qs: signed-in read" on public.question_sets for select using (
  auth.uid() is not null
  and ((published and (owner_id is null or owner_id = auth.uid())) or public.is_admin()));

create or replace function public.can_open_set(p_set_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.question_sets s
     where s.id = p_set_id and s.published
       and (s.owner_id is null or s.owner_id = auth.uid() or public.is_admin())
       and (s.opens_at is null or s.opens_at <= now() or public.is_admin())
       and (s.is_free_sample or public.has_paid_access() or s.free_count > 0)
  );
$$;

-- same as before, except the 0.06 penalty follows the set's negative_marking switch
create or replace function public.score_attempt(p_attempt_id uuid, p_mark boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare a public.attempts; c int; w int; penalty numeric;
begin
  select * into a from public.attempts where id = p_attempt_id;
  select case when s.negative_marking then 0.06 else 0 end into penalty
    from public.question_sets s where s.id = a.set_id;
  if p_mark then
    update public.attempt_answers aa set is_correct = (aa.answer = o.is_true)
      from public.question_options o
     where aa.attempt_id = a.id and o.id = aa.option_id and aa.answer is not null;
    update public.attempt_answers set is_correct = null where attempt_id = a.id and answer is null;
  end if;
  select count(*) filter (where aa.answer is not null and aa.answer = o.is_true),
         count(*) filter (where aa.answer is not null and aa.answer <> o.is_true)
    into c, w
    from public.question_set_items i
    join public.question_options o on o.question_id = i.question_id
    left join public.attempt_answers aa on aa.attempt_id = a.id and aa.option_id = o.id
   where i.set_id = a.set_id and (a.free_limit is null or i.position <= a.free_limit);
  update public.attempts
     set n_correct = c, n_wrong = w, n_blank = a.n_questions * 4 - c - w, score = round(c * 0.25 - w * penalty, 2)
   where id = a.id;
end $$;

-- p_picks: {"<topic set id>": how many, ...}. Returns the id of the started exam attempt.
create or replace function public.create_custom_test(p_picks jsonb, p_minutes int, p_negative boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_set uuid; v_total int; r record; v_added int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.has_paid_access() then raise exception 'locked'; end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 300 then raise exception 'bad time'; end if;

  select coalesce(sum(value::int), 0) into v_total from jsonb_each_text(p_picks) where value::int > 0;
  if v_total < 1 or v_total > 150 then raise exception 'choose 1 to 150 questions'; end if;

  insert into public.question_sets (ext_id, kind, title, duration_min, owner_id, negative_marking)
  values ('custom-' || gen_random_uuid(), 'custom', 'My mock', p_minutes, auth.uid(), coalesce(p_negative, true))
  returning id into v_set;

  for r in
    select s.id, p.value::int as n
      from jsonb_each_text(p_picks) p
      join public.question_sets s on s.id = p.key::uuid and s.kind = 'topic' and s.published
     where p.value::int > 0
     order by s.sort, s.title
  loop
    insert into public.question_set_items (set_id, question_id, position)
    select v_set, x.question_id,
           (select count(*) from public.question_set_items where set_id = v_set) + row_number() over ()
      from (select i.question_id from public.question_set_items i
             where i.set_id = r.id
               and not exists (select 1 from public.question_set_items y where y.set_id = v_set and y.question_id = i.question_id)
             order by random() limit r.n) x;
  end loop;

  select count(*) into v_added from public.question_set_items where set_id = v_set;
  if v_added = 0 then raise exception 'choose 1 to 150 questions'; end if;
  update public.question_sets set title = 'My mock · ' || v_added || ' question' || case when v_added = 1 then '' else 's' end
   where id = v_set;

  return public.start_attempt(v_set, 'exam');
end $$;

revoke all on function public.create_custom_test(jsonb, int, boolean) from public, anon;
grant execute on function public.create_custom_test(jsonb, int, boolean) to authenticated;
revoke all on function public.score_attempt(uuid, boolean) from public, anon, authenticated;

-- Every question a custom mock can draw from, filed under its topic: the topic sets, plus questions that
-- only sit in a past paper or mock. A mock whose answers aren't out yet is never used.
create or replace function public.custom_pool()
returns table (topic_id uuid, question_id uuid) language sql stable security definer set search_path = public as $$
  with topics as (
    select id, ext_id, chapter_id from public.question_sets where kind = 'topic' and published
  ), in_topic as (
    select t.id as topic_id, i.question_id from topics t join public.question_set_items i on i.set_id = t.id
  )
  select topic_id, question_id from in_topic
  union
  select t.id, q.id
    from public.questions q
    join topics t on case
           when t.ext_id like 'topic-subject-%' then q.subject_id = (select c.subject_id from public.chapters c where c.id = t.chapter_id)
           else q.chapter_id = t.chapter_id end
   where not exists (select 1 from in_topic x where x.question_id = q.id)
     and exists (select 1 from public.question_set_items i join public.question_sets s on s.id = i.set_id
                  where i.question_id = q.id and s.published and s.kind in ('pyq','model')
                    and (s.opens_at is null or s.opens_at <= now())
                    and (not s.hide_results or s.results_published_at is not null));
$$;
revoke all on function public.custom_pool() from public, anon, authenticated;

create or replace function public.custom_pool_counts()
returns table (topic_id uuid, n int) language sql stable security definer set search_path = public as $$
  select p.topic_id, count(*)::int from public.custom_pool() p where auth.uid() is not null group by 1;
$$;
revoke all on function public.custom_pool_counts() from public, anon;
grant execute on function public.custom_pool_counts() to authenticated;

create or replace function public.create_custom_test(p_picks jsonb, p_minutes int, p_negative boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_set uuid; v_total int; r record; v_added int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.has_paid_access() then raise exception 'locked'; end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 300 then raise exception 'bad time'; end if;

  select coalesce(sum(value::int), 0) into v_total from jsonb_each_text(p_picks) where value::int > 0;
  if v_total < 1 or v_total > 150 then raise exception 'choose 1 to 150 questions'; end if;

  insert into public.question_sets (ext_id, kind, title, duration_min, owner_id, negative_marking)
  values ('custom-' || gen_random_uuid(), 'custom', 'My mock', p_minutes, auth.uid(), coalesce(p_negative, true))
  returning id into v_set;

  for r in
    select s.id, p.value::int as n
      from jsonb_each_text(p_picks) p
      join public.question_sets s on s.id = p.key::uuid and s.kind = 'topic' and s.published
     where p.value::int > 0
     order by s.sort, s.title
  loop
    insert into public.question_set_items (set_id, question_id, position)
    select v_set, x.question_id,
           (select count(*) from public.question_set_items where set_id = v_set) + row_number() over ()
      from (select c.question_id from public.custom_pool() c
             where c.topic_id = r.id
               and not exists (select 1 from public.question_set_items y where y.set_id = v_set and y.question_id = c.question_id)
             order by random() limit r.n) x;
  end loop;

  select count(*) into v_added from public.question_set_items where set_id = v_set;
  if v_added = 0 then raise exception 'choose 1 to 150 questions'; end if;
  update public.question_sets set title = 'My mock · ' || v_added || ' question' || case when v_added = 1 then '' else 's' end
   where id = v_set;

  return public.start_attempt(v_set, 'exam');
end $$;
