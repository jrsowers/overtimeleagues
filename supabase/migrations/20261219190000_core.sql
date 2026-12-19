-- Overtime Leagues core schema.
--
-- Access model: the browser never talks to the database. Every table has RLS on
-- with NO policies, and anon/authenticated hold no grants, so the publishable
-- key reads nothing. The server checks who is asking (src/lib/data) and uses
-- the secret key. Rosters stay private until lock because only that layer can
-- read them.

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 40),
  can_create_leagues boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.seasons (
  year int primary key,
  first_kickoff timestamptz,
  -- Set once all 14 playoff teams are known. Roster building opens then.
  teams_set_at timestamptz,
  -- A finished past season, loaded for the demo. Live sync skips it.
  is_replay boolean not null default false
);

create table public.playoff_teams (
  year int not null references public.seasons(year) on delete cascade,
  team text not null,
  name text not null,
  nickname text not null,
  conference text not null check (conference in ('AFC', 'NFC')),
  seed smallint not null check (seed between 1 and 7),
  has_bye boolean not null default false,
  primary key (year, team),
  unique (year, conference, seed)
);

create table public.players (
  year int not null,
  player_id text not null,
  full_name text not null,
  position text not null check (position in ('QB', 'RB', 'WR', 'TE', 'K', 'DEF')),
  team text not null,
  injury_status text,
  season_points numeric(7, 2) not null default 0,
  available boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (year, player_id),
  foreign key (year, team) references public.playoff_teams(year, team) on delete cascade
);
create index players_pool on public.players (year, position, season_points desc);

create table public.games (
  id text primary key,
  year int not null references public.seasons(year) on delete cascade,
  round smallint not null check (round between 1 and 4),
  kickoff timestamptz not null,
  home text,
  away text,
  home_score smallint not null default 0,
  away_score smallint not null default 0,
  state text not null default 'pre' check (state in ('pre', 'in', 'post')),
  detail text,
  winner text,
  final_at timestamptz,
  updated_at timestamptz not null default now()
);
create index games_round on public.games (year, round);

create table public.player_stats (
  year int not null,
  round smallint not null check (round between 1 and 4),
  player_id text not null,
  stats jsonb not null,
  points numeric(7, 2) not null,
  appeared boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (year, round, player_id),
  foreign key (year, player_id) references public.players(year, player_id) on delete cascade
);

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name text not null check (char_length(name) between 3 and 60),
  year int not null references public.seasons(year),
  commissioner_id uuid references public.profiles(id) on delete set null,
  invite_code text not null unique,
  visibility text not null default 'members' check (visibility in ('members', 'public')),
  -- Optional earlier deadline. Never later than an hour before first kickoff.
  lock_at timestamptz,
  entry_fee_cents int not null default 0 check (entry_fee_cents between 0 and 100000),
  payment_note text check (char_length(payment_note) <= 300),
  finalized_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  manager_name text not null check (char_length(manager_name) between 1 and 40),
  team_name text not null check (char_length(team_name) between 1 and 40),
  -- Work in progress. The counting roster is entry_players.
  draft jsonb not null default '[]',
  submitted_at timestamptz,
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  unique (league_id, user_id),
  unique (league_id, team_name)
);

create table public.entry_players (
  entry_id uuid not null references public.entries(id) on delete cascade,
  slot text not null check (slot in
    ('QB1','QB2','RB1','RB2','RB3','RB4','WR1','WR2','WR3','WR4','TE1','TE2','K1','K2','DEF1','DEF2')),
  year int not null,
  player_id text not null,
  primary key (entry_id, slot),
  unique (entry_id, player_id),
  foreign key (year, player_id) references public.players(year, player_id)
);
create index entry_players_player on public.entry_players (year, player_id);

create table public.score_adjustments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries(id) on delete cascade,
  round smallint not null check (round between 1 and 4),
  points numeric(6, 2) not null check (points <> 0),
  reason text not null check (char_length(reason) between 3 and 200),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index score_adjustments_entry on public.score_adjustments (entry_id);

create table public.recaps (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  round smallint not null check (round between 1 and 4),
  title text not null check (char_length(title) between 3 and 120),
  summary text not null,
  body jsonb not null,
  commissioner_note text check (char_length(commissioner_note) <= 5000),
  published_at timestamptz not null default now(),
  unique (league_id, round)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  league_id uuid references public.leagues(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_league on public.audit_log (league_id, created_at desc);

create table public.sync_runs (
  id bigint generated always as identity primary key,
  kind text not null,
  ok boolean not null,
  detail jsonb not null default '{}',
  finished_at timestamptz not null default now()
);
create index sync_runs_latest on public.sync_runs (kind, ok, finished_at desc);

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

/** The moment rosters lock: an hour before first kickoff, or earlier if the league says so. */
create function public.league_lock_at(p_league uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select least(l.lock_at, s.first_kickoff - interval '1 hour')
  from public.leagues l join public.seasons s on s.year = l.year where l.id = p_league
$$;

/**
 * The only way a roster becomes official. The deadline and every roster rule
 * are enforced here, in one transaction, so a slow request or an edited form
 * cannot slip a late or illegal roster through.
 */
create function public.submit_roster(p_entry uuid, p_actor uuid, p_slots jsonb, p_override boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e public.entries; l public.leagues; s public.seasons; n int; bad text;
begin
  select * into e from public.entries where id = p_entry for update;
  if not found then raise exception 'ENTRY_NOT_FOUND'; end if;
  select * into l from public.leagues where id = e.league_id;
  select * into s from public.seasons where year = l.year;

  if p_override then
    if l.commissioner_id is distinct from p_actor then raise exception 'NOT_ALLOWED'; end if;
  elsif e.user_id is distinct from p_actor then raise exception 'NOT_ALLOWED';
  end if;
  if p_actor is null then raise exception 'NOT_ALLOWED'; end if;
  if l.finalized_at is not null then raise exception 'LEAGUE_FINAL'; end if;
  if s.teams_set_at is null or s.first_kickoff is null then raise exception 'NOT_OPEN'; end if;
  if not p_override and clock_timestamp() >= public.league_lock_at(l.id) then raise exception 'LOCKED'; end if;

  create temp table picks on commit drop as
    select x.slot, x.player_id, p.position, p.team
    from jsonb_to_recordset(p_slots) as x(slot text, player_id text)
    left join public.players p on p.year = l.year and p.player_id = x.player_id;

  select count(*) into n from pg_temp.picks;
  if n <> 16 or (select count(distinct slot) from pg_temp.picks) <> 16 then raise exception 'INCOMPLETE'; end if;
  if (select count(distinct player_id) from pg_temp.picks) <> 16 then raise exception 'DUPLICATE_PLAYER'; end if;
  if exists (select 1 from pg_temp.picks where team is null) then raise exception 'UNKNOWN_PLAYER'; end if;
  if exists (select 1 from pg_temp.picks where regexp_replace(slot, '[0-9]+$', '') <> position) then raise exception 'WRONG_POSITION'; end if;
  select t.team into bad from public.playoff_teams t left join pg_temp.picks k on k.team = t.team
    where t.year = l.year group by t.team having count(k.slot) not between 1 and 2 limit 1;
  if bad is not null then raise exception 'TEAM_COUNT'; end if;

  delete from public.entry_players where entry_id = p_entry;
  insert into public.entry_players (entry_id, slot, year, player_id)
    select p_entry, slot, l.year, player_id from pg_temp.picks;
  update public.entries set submitted_at = now(), draft = p_slots where id = p_entry;
  insert into public.audit_log (league_id, actor_id, action, detail)
    values (l.id, p_actor, case when p_override then 'roster.override' else 'roster.submit' end, jsonb_build_object('entry', p_entry, 'slots', p_slots));
  drop table pg_temp.picks;
end $$;

revoke all on function public.league_lock_at(uuid) from public, anon, authenticated;
revoke all on function public.submit_roster(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.league_lock_at(uuid) to service_role;
grant execute on function public.submit_roster(uuid, uuid, jsonb, boolean) to service_role;
