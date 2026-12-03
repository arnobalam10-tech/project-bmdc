-- Each live class knows its course number (1–48) and teacher, so the Schedule tab can show its date,
-- a Meet link before it ends (paid only) and its recording after.
alter table public.live_sessions add column if not exists class_no int;
alter table public.live_sessions add column if not exists teacher text;
create unique index if not exists live_sessions_class_no_key on public.live_sessions (class_no) where class_no is not null;

drop function if exists public.get_live_sessions(boolean);
create function public.get_live_sessions(p_include_past boolean default false)
returns table (id uuid, title text, description text, meet_url text, starts_at timestamptz,
               duration_min int, audience text, locked boolean, class_no int, teacher text)
language sql stable security definer set search_path = public as $$
  select s.id, s.title, s.description,
         case when s.audience = 'all' or public.has_paid_access() then s.meet_url else null end,
         s.starts_at, s.duration_min, s.audience,
         not (s.audience = 'all' or public.has_paid_access()),
         s.class_no, s.teacher
    from public.live_sessions s
   where auth.uid() is not null
     and (p_include_past or s.starts_at + make_interval(mins => s.duration_min) > now())
   order by s.starts_at;
$$;
revoke execute on function public.get_live_sessions(boolean) from public, anon;
grant execute on function public.get_live_sessions(boolean) to authenticated;
