-- Build your own mock: past papers can be picked too (the source id is a topic set or a past paper).

create or replace function public.custom_pool()
returns table (topic_id uuid, question_id uuid) language sql stable security definer set search_path = public as $$
  with topics as (
    select id, ext_id, chapter_id from public.question_sets where kind = 'topic' and published
  ), in_topic as (
    select t.id as topic_id, i.question_id from topics t join public.question_set_items i on i.set_id = t.id
  )
  select topic_id, question_id from in_topic
  union
  -- each past paper can also be picked from on its own
  select s.id, i.question_id from public.question_sets s join public.question_set_items i on i.set_id = s.id
   where s.kind = 'pyq' and s.published and (s.opens_at is null or s.opens_at <= now())
     and (not s.hide_results or s.results_published_at is not null)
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
      join public.question_sets s on s.id = p.key::uuid and s.kind in ('topic','pyq') and s.published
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
