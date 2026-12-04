-- Grace students: paid access as a favour, no money taken. They keep full access but are left out of
-- the "Paid" count and the revenue on the admin Overview.
alter table public.profiles add column if not exists grace boolean not null default false;

-- the first grace students were set by hand in the database (Admin → Students → Manage → Mark as grace)

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.profiles where role = 'student'),
    'paid', (select count(*) from public.profiles where role = 'student' and is_paid and not grace and (access_expires_at is null or access_expires_at > now())),
    'grace', (select count(*) from public.profiles where role = 'student' and is_paid and grace and (access_expires_at is null or access_expires_at > now())),
    'expired', (select count(*) from public.profiles where role = 'student' and is_paid and access_expires_at <= now()),
    'free', (select count(*) from public.profiles where role = 'student' and not is_paid),
    'today', (select count(*) from public.profiles where role = 'student' and created_at >= date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka'),
    'week', (select count(*) from public.profiles where role = 'student' and created_at >= now() - interval '7 days'),
    'revenue', (select coalesce(sum(pay.amount), 0) from public.payments pay join public.profiles p on p.id = pay.user_id where not p.grace),
    'signups_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d, 'count', n) order by d) from (
        select (created_at at time zone 'Asia/Dhaka')::date d, count(*) n
          from public.profiles where role = 'student' and created_at > now() - interval '30 days'
         group by 1) t), '[]'::jsonb)
  );
end $$;
