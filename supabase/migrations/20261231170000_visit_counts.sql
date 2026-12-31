-- How many people each ad brings, and how far they get. Daily totals only: no visitor, address or time of day.
create table public.visit_counts (
  day date not null,
  -- The name in the ad's link, or blank for everyone who came another way.
  ad text not null check (ad ~ '^[a-z0-9-]{0,40}$'),
  step text not null check (step in ('visit', 'builder', 'score', 'form', 'asked')),
  n int not null default 1,
  primary key (day, ad, step)
);
/** Adds one to today's total for each step. Links can be made up, so a day holds 100 ad names and the rest share one. */
create function public.count_visit(p_ad text, p_steps jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'America/New_York')::date;
  name text := p_ad;
begin
  if not exists (select 1 from public.visit_counts where day = today and ad = name)
    and (select count(distinct ad) from public.visit_counts where day = today) >= 100
  then name := 'other'; end if;
  insert into public.visit_counts as v (day, ad, step)
  select distinct today, name, s from jsonb_array_elements_text(p_steps) s
  on conflict (day, ad, step) do update set n = v.n + 1;
  return true;
end $$;
/** The last 90 days, one row for each ad. */
create function public.admin_visits() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.visit desc, x.ad), '[]') from (
    select ad,
      coalesce(sum(n) filter (where step = 'visit'), 0) as visit,
      coalesce(sum(n) filter (where step = 'builder'), 0) as builder,
      coalesce(sum(n) filter (where step = 'score'), 0) as score,
      coalesce(sum(n) filter (where step = 'form'), 0) as form,
      coalesce(sum(n) filter (where step = 'asked'), 0) as asked
    from public.visit_counts where day > (now() at time zone 'America/New_York')::date - 90
    group by ad
  ) x
$$;

/** As before, and clears out anyone else's count that ran out over a day ago, as the privacy policy says. */
create or replace function public.allow_try(p_key text, p_limit int, p_seconds int) returns boolean
language sql volatile security definer set search_path = '' as $$
  -- Skips rows another visitor's try is holding, so two at once never wait on each other.
  delete from public.rate_limits where key in (
    select key from public.rate_limits where resets_at < now() - interval '1 day' and key <> p_key for update skip locked
  );
  insert into public.rate_limits as r (key, resets_at) values (p_key, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when r.resets_at <= now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
  returning hits <= p_limit
$$;

alter table public.visit_counts enable row level security;
revoke all on public.visit_counts from anon, authenticated;
grant all on public.visit_counts to service_role;
revoke all on function public.count_visit(text, jsonb) from public, anon, authenticated;
revoke all on function public.admin_visits() from public, anon, authenticated;
grant execute on function public.count_visit(text, jsonb) to service_role;
grant execute on function public.admin_visits() to service_role;
