-- Anyone can run a league, and once a league starts nobody can bend it.

-- ---- Homepage list -----------------------------------------------------------
create table public.signups (
  email text primary key check (char_length(email) between 3 and 200 and email = lower(email)),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  -- Set when the "leagues are open" email goes out, so nobody gets it twice.
  notified_at timestamptz
);

-- ---- Creating leagues --------------------------------------------------------
-- Open to every account. Turning this off for one account now blocks it.
alter table public.profiles alter column can_create_leagues set default true;
update public.profiles set can_create_leagues = true;
-- Claude writes recaps by hand only for leagues this person runs or plays in. The
-- site owner turns it on for people they know, so strangers can't queue up work.
alter table public.profiles add column hand_recaps boolean not null default false;

-- ---- Slowing down abuse ------------------------------------------------------
create table public.rate_limits (
  -- What is being limited, then a keyed hash of who. Never an address.
  key text primary key,
  hits int not null default 1,
  resets_at timestamptz not null
);
/** Counts one try. False once there have been more than p_limit inside the window. */
create function public.allow_try(p_key text, p_limit int, p_seconds int) returns boolean
language sql volatile security definer set search_path = '' as $$
  insert into public.rate_limits as r (key, resets_at) values (p_key, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when r.resets_at <= now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
  returning hits <= p_limit
$$;

-- ---- When a league starts ----------------------------------------------------
/** True from the moment rosters lock. A replayed past season never counts. */
create function public.league_started(p_league uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select coalesce((
    select not s.is_replay and s.teams_set_at is not null and clock_timestamp() >= public.league_lock_at(l.id)
    from public.leagues l join public.seasons s on s.year = l.year where l.id = p_league
  ), false)
$$;

/**
 * The last word on fairness. After the start, no roster changes, no team comes or
 * goes and no setting moves, whatever the app asks for. When a league or a team is
 * deleted before the start its parent row is already gone here, so that still works.
 */
create function public.guard_started() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lid uuid;
begin
  if tg_table_name = 'leagues' then
    if tg_op = 'UPDATE' and
      (new.name, new.year, new.lock_at, new.entry_fee_cents, new.prize_split, new.payment_note, new.payment_methods, new.joining_open, new.max_teams)
      is not distinct from
      (old.name, old.year, old.lock_at, old.entry_fee_cents, old.prize_split, old.payment_note, old.payment_methods, old.joining_open, old.max_teams)
    then return new; end if;
    lid := old.id;
  elsif tg_table_name = 'entries' then
    lid := case when tg_op = 'DELETE' then old.league_id else new.league_id end;
  elsif tg_op = 'DELETE' then
    select league_id into lid from public.entries where id = old.entry_id;
  else
    select league_id into lid from public.entries where id = new.entry_id;
  end if;
  if public.league_started(lid) then raise exception 'LOCKED'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
/**
 * Rosters go public at the start, and a payment decides who is eligible. So from
 * then on a team can be marked paid but never unpaid, and it keeps its name.
 */
create function public.guard_team() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if ((old.paid and not new.paid)
      or (new.league_id, new.team_name, new.manager_name, new.submitted_at)
        is distinct from (old.league_id, old.team_name, old.manager_name, old.submitted_at))
    and public.league_started(old.league_id)
  then raise exception 'LOCKED'; end if;
  return new;
end $$;
create trigger entries_team_guard before update on public.entries
  for each row execute function public.guard_team();
create trigger leagues_guard before update or delete on public.leagues
  for each row execute function public.guard_started();
create trigger entries_guard before insert or delete on public.entries
  for each row execute function public.guard_started();
create trigger entry_players_guard before insert or update or delete on public.entry_players
  for each row execute function public.guard_started();

-- ---- Joining -----------------------------------------------------------------
-- Someone the League Manager removed cannot walk back in with the same link.
-- A new link clears the list, because whoever has it was given it on purpose.
create table public.removed_members (
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (league_id, user_id)
);
-- "Pat Attack" and "PAT ATTACK" are the same team to anyone reading a leaderboard.
create unique index entries_team_name_ci on public.entries (league_id, lower(team_name));

/** The only way into a league. One at a time per league, so a full league stays full. Returns its slug. */
create function public.join_league(p_code text, p_user uuid, p_manager text, p_team text) returns text
language plpgsql security definer set search_path = '' as $$
declare l public.leagues;
begin
  select * into l from public.leagues where invite_code = p_code for update;
  if not found then raise exception 'NO_INVITE'; end if;
  if exists (select 1 from public.entries where league_id = l.id and user_id = p_user) then return l.slug; end if;
  if exists (select 1 from public.removed_members where league_id = l.id and user_id = p_user) then raise exception 'REMOVED'; end if;
  if l.finalized_at is not null or public.league_started(l.id) then raise exception 'LOCKED'; end if;
  if not l.joining_open then raise exception 'PAUSED'; end if;
  if (select count(*) from public.entries where league_id = l.id) >= coalesce(l.max_teams, 200) then raise exception 'FULL'; end if;
  insert into public.entries (league_id, user_id, manager_name, team_name) values (l.id, p_user, p_manager, p_team);
  return l.slug;
end $$;

-- ---- Rosters -----------------------------------------------------------------
-- As before, without the League Manager's way around the deadline.
drop function public.submit_roster(uuid, uuid, jsonb, boolean);
create function public.submit_roster(p_entry uuid, p_actor uuid, p_slots jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e public.entries; l public.leagues; s public.seasons; n int; bad text;
begin
  select * into e from public.entries where id = p_entry for update;
  if not found then raise exception 'ENTRY_NOT_FOUND'; end if;
  select * into l from public.leagues where id = e.league_id;
  select * into s from public.seasons where year = l.year;

  if p_actor is null or e.user_id is distinct from p_actor then raise exception 'NOT_ALLOWED'; end if;
  if l.finalized_at is not null then raise exception 'LEAGUE_FINAL'; end if;
  if s.teams_set_at is null or s.first_kickoff is null then raise exception 'NOT_OPEN'; end if;
  if clock_timestamp() >= public.league_lock_at(l.id) then raise exception 'LOCKED'; end if;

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
    values (l.id, p_actor, 'roster.submit', jsonb_build_object('entry', p_entry, 'slots', p_slots));
  drop table pg_temp.picks;
end $$;

-- ---- Nobody but the server ---------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['signups', 'rate_limits', 'removed_members'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke all on function public.allow_try(text, int, int) from public, anon, authenticated;
revoke all on function public.league_started(uuid) from public, anon, authenticated;
revoke all on function public.guard_started() from public, anon, authenticated;
revoke all on function public.guard_team() from public, anon, authenticated;
revoke all on function public.join_league(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.submit_roster(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.allow_try(text, int, int) to service_role;
grant execute on function public.league_started(uuid) to service_role;
grant execute on function public.join_league(text, uuid, text, text) to service_role;
grant execute on function public.submit_roster(uuid, uuid, jsonb) to service_role;
