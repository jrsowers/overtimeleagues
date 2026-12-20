-- Recap emails: who wants them, and proof that nobody gets the same one twice.
alter table public.entries
  add column recap_emails boolean not null default true,
  -- Lets an opt-out link work without signing in. Only ever shown to the person it belongs to.
  add column email_token uuid not null unique default gen_random_uuid();

create table public.recap_emails (
  recap_id uuid not null references public.recaps(id) on delete cascade,
  entry_id uuid not null references public.entries(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  attempts smallint not null default 1,
  sent_at timestamptz,
  provider_id text,
  error text,
  primary key (recap_id, entry_id)
);
create index recap_emails_entry on public.recap_emails (entry_id);
alter table public.recap_emails enable row level security;
revoke all on public.recap_emails from anon, authenticated;
grant all on public.recap_emails to service_role;

/**
 * Hands out the people still owed a recap, marking each as taken in the same
 * step, so two overlapping runs can never email the same person. A send that
 * never reported back is offered again after 20 minutes, four tries in all.
 */
create function public.claim_recap_emails(p_recap uuid, p_limit int default 100) returns jsonb
language sql volatile security definer set search_path = '' as $$
  with due as (
    select e.id
    from public.recaps r
    join public.entries e on e.league_id = r.league_id
    left join public.recap_emails m on m.recap_id = r.id and m.entry_id = e.id
    where r.id = p_recap and e.user_id is not null and e.recap_emails
      and (m.entry_id is null
        or (m.sent_at is null and m.attempts < 4 and m.claimed_at < now() - interval '20 minutes'))
    order by e.created_at, e.id
    limit p_limit
  ), claimed as (
    insert into public.recap_emails as m (recap_id, entry_id) select p_recap, id from due
    on conflict (recap_id, entry_id) do update set claimed_at = now(), attempts = m.attempts + 1, error = null
      where m.sent_at is null and m.claimed_at < now() - interval '20 minutes'
    returning m.entry_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('entry_id', e.id, 'token', e.email_token, 'email', u.email)), '[]')
  from claimed c
  join public.entries e on e.id = c.entry_id
  join auth.users u on u.id = e.user_id
  where u.email is not null
$$;
revoke execute on function public.claim_recap_emails(uuid, int) from public, anon, authenticated;
grant execute on function public.claim_recap_emails(uuid, int) to service_role;
