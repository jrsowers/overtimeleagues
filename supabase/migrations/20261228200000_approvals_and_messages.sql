-- The site owner approves who may run a league, everyone is capped at five, and
-- League Managers choose which updates their league gets and can write their own.

-- ---- Super Admin -------------------------------------------------------------
-- Turned on by hand with `npm run super-admin`. Nothing in the app can set it.
alter table public.profiles add column is_super_admin boolean not null default false;

-- ---- Asking to start a league ------------------------------------------------
-- An approval belongs to an email address, so it works before that person has an account.
create table public.league_requests (
  email text primary key check (char_length(email) between 3 and 200 and email = lower(email)),
  name text not null check (char_length(name) between 1 and 60),
  link text not null check (char_length(link) <= 300 and link ~ '^https?://'),
  teams int not null check (teams between 2 and 200),
  paid boolean not null,
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null,
  -- Sent while signed in, so the address is proven. Otherwise anyone could have typed it.
  signed_in boolean not null default false,
  -- When the approval email went out. Empty on an approved request means it didn't.
  notified_at timestamptz
);
alter table public.profiles drop column can_create_leagues;

-- ---- Five at most ------------------------------------------------------------
/** One person can run five leagues a season and play in five. Locks their profile, so two tries at once can't both be the fifth. */
create function public.guard_caps() returns trigger
language plpgsql security definer set search_path = '' as $$
declare who uuid; yr int;
begin
  if tg_table_name = 'leagues' then
    who := new.commissioner_id; yr := new.year;
  else
    who := new.user_id; select year into yr from public.leagues where id = new.league_id;
  end if;
  if who is null or (select is_replay from public.seasons where year = yr) then return new; end if;
  perform 1 from public.profiles where id = who for update;
  if tg_table_name = 'leagues' then
    if (select count(*) from public.leagues where commissioner_id = who and year = yr) >= 5
    then raise exception 'TOO_MANY_RUN'; end if;
  elsif (select count(*) from public.entries e join public.leagues l on l.id = e.league_id
         where e.user_id = who and l.year = yr) >= 5
  then raise exception 'TOO_MANY_JOINED'; end if;
  return new;
end $$;
create trigger leagues_caps before insert on public.leagues
  for each row execute function public.guard_caps();
create trigger entries_caps before insert on public.entries
  for each row execute function public.guard_caps();

-- ---- Updates -----------------------------------------------------------------
alter table public.leagues
  -- auto: Blitz's recaps. manual: only what the League Manager writes. both: both.
  add column updates text not null default 'both' check (updates in ('auto', 'manual', 'both')),
  -- Claude writes this league's recaps by hand. Only the Super Admin can turn it on.
  add column hand_recaps boolean not null default false;

create table public.league_updates (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text check (char_length(author_name) <= 40),
  -- Where replies go. Shown to nobody on the site.
  reply_to text,
  subject text not null check (char_length(subject) between 1 and 100),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index league_updates_league on public.league_updates (league_id, created_at desc);
-- No foreign keys on purpose: deleting a league or a team must not hand back the day's emails.
create table public.update_emails (
  update_id uuid not null,
  entry_id uuid not null,
  claimed_at timestamptz not null default now(),
  attempts smallint not null default 1,
  sent_at timestamptz,
  provider_id text,
  error text,
  primary key (update_id, entry_id)
);
create index update_emails_sent on public.update_emails (sent_at);

/**
 * Hands out people owed a message, each one once, and never more than p_cap in 24 hours
 * across every league. The lock makes the count and the claim one step. Leagues take
 * turns, so a big one can't keep the others waiting. p_only is a message sent just now.
 * People who joined after a message was written don't get it by email.
 */
create function public.claim_update_emails(p_cap int, p_only uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare used int; people jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('update_emails'));
  select count(*) into used from public.update_emails
  where sent_at > now() - interval '24 hours'
    or (sent_at is null and error is null and claimed_at > now() - interval '20 minutes');
  with due as (
    select r.id as update_id, e.id as entry_id, r.created_at,
      row_number() over (partition by r.league_id order by r.created_at, e.created_at, e.id) as turn
    from public.league_updates r
    join public.entries e on e.league_id = r.league_id and e.created_at <= r.created_at
    left join public.update_emails m on m.update_id = r.id and m.entry_id = e.id
    where (p_only is null or r.id = p_only) and r.created_at > now() - interval '7 days'
      and e.user_id is not null and e.recap_emails
      and (m.entry_id is null
        or (m.sent_at is null and m.attempts < 4 and m.claimed_at < now() - interval '20 minutes'))
    order by turn, r.created_at
    limit greatest(p_cap - used, 0)
  ), claimed as (
    insert into public.update_emails as m (update_id, entry_id) select update_id, entry_id from due
    on conflict (update_id, entry_id) do update set claimed_at = now(), attempts = m.attempts + 1, error = null
    returning m.update_id, m.entry_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'update_id', c.update_id, 'entry_id', e.id, 'token', e.email_token, 'email', u.email)), '[]') into people
  from claimed c
  join public.entries e on e.id = c.entry_id
  join auth.users u on u.id = e.user_id
  where u.email is not null;
  return people;
end $$;

-- ---- What the Super Admin sees ----------------------------------------------
/** Every league that season and who runs it. Counts only: no rosters, whoever is asking. */
create function public.admin_leagues(p_year int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (
    select l.id, l.slug, l.name, l.entry_fee_cents, l.updates, l.hand_recaps, l.created_at,
      u.email as manager_email,
      coalesce(p.display_name, (select e.manager_name from public.entries e where e.league_id = l.id and e.user_id = p.id)) as manager,
      (select count(*) from public.entries e where e.league_id = l.id) as teams,
      (select count(*) from public.entries e where e.league_id = l.id and e.submitted_at is not null) as rosters
    from public.leagues l
    left join public.profiles p on p.id = l.commissioner_id
    left join auth.users u on u.id = p.id
    where l.year = p_year
  ) x
$$;
/** Who to tell about a new request. */
create function public.super_admin_emails() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(u.email), '[]')
  from public.profiles p join auth.users u on u.id = p.id
  where p.is_super_admin and u.email is not null
$$;

-- ---- Nobody but the server ---------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['league_requests', 'league_updates', 'update_emails'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke all on function public.guard_caps() from public, anon, authenticated;
revoke all on function public.claim_update_emails(int, uuid) from public, anon, authenticated;
revoke all on function public.admin_leagues(int) from public, anon, authenticated;
revoke all on function public.super_admin_emails() from public, anon, authenticated;
grant execute on function public.claim_update_emails(int, uuid) to service_role;
grant execute on function public.admin_leagues(int) to service_role;
grant execute on function public.super_admin_emails() to service_role;
