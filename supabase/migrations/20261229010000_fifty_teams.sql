-- No league goes past 50 teams, whatever its own limit says. src/lib/limits.ts words it.
update public.leagues set max_teams = 50 where max_teams > 50;
update public.league_requests set teams = 50 where teams > 50;
alter table public.leagues
  drop constraint leagues_max_teams_check,
  add constraint leagues_max_teams_check check (max_teams between 2 and 50);
alter table public.league_requests
  drop constraint league_requests_teams_check,
  add constraint league_requests_teams_check check (teams between 4 and 50) not valid;

-- As before, with a lower ceiling.
create or replace function public.join_league(p_code text, p_user uuid, p_manager text, p_team text) returns text
language plpgsql security definer set search_path = '' as $$
declare l public.leagues;
begin
  select * into l from public.leagues where invite_code = p_code for update;
  if not found then raise exception 'NO_INVITE'; end if;
  if exists (select 1 from public.entries where league_id = l.id and user_id = p_user) then return l.slug; end if;
  if exists (select 1 from public.removed_members where league_id = l.id and user_id = p_user) then raise exception 'REMOVED'; end if;
  if l.finalized_at is not null or public.league_started(l.id) then raise exception 'LOCKED'; end if;
  if not l.joining_open then raise exception 'PAUSED'; end if;
  if not exists (select 1 from auth.users where id = p_user and email is not null) then raise exception 'NO_EMAIL'; end if;
  if (select count(*) from public.entries where league_id = l.id) >= coalesce(l.max_teams, 50) then raise exception 'FULL'; end if;
  insert into public.entries (league_id, user_id, manager_name, team_name) values (l.id, p_user, p_manager, p_team);
  return l.slug;
end $$;
