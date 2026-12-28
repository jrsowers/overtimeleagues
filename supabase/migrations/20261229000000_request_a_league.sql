-- One form asks for approval and describes the league, so an approval can set the league up.
alter table public.league_requests rename column link to proof;
alter table public.league_requests
  drop constraint league_requests_link_check,
  add constraint league_requests_proof_check check (char_length(proof) between 1 and 500),
  drop constraint league_requests_name_check,
  add constraint league_requests_name_check check (char_length(name) between 1 and 40) not valid,
  drop constraint league_requests_teams_check,
  add constraint league_requests_teams_check check (teams between 4 and 200) not valid,
  drop column note,
  -- The defaults fill in requests sent before these questions existed, then go away.
  add column heard text not null default 'Not asked' check (char_length(heard) between 1 and 120),
  add column league_name text not null default 'New League' check (char_length(league_name) between 3 and 60),
  add column money text not null default 'free' check (money in ('free', 'paid', 'unsure')),
  add column fee_cents int not null default 0 check (fee_cents between 0 and 100000),
  -- Kinds of payment only (src/lib/league-request.ts). Usernames are never asked for here.
  add column pay_by text[] not null default '{}' check (cardinality(pay_by) <= 10),
  add column pay_other text check (char_length(pay_other) between 1 and 100),
  -- Empty when they run the league without playing in it.
  add column team_name text check (char_length(team_name) between 1 and 40),
  -- When this request became a league. Whoever sets it makes the league, so it happens once.
  add column set_up_at timestamptz;
update public.league_requests set money = 'unsure' where paid;
update public.league_requests set set_up_at = now() where status = 'approved';
alter table public.league_requests
  drop column paid,
  alter column heard drop default,
  alter column league_name drop default,
  alter column money drop default;

/** The account behind an approved address, if its owner has proven it's theirs by signing in. */
create function public.user_for_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) and email_confirmed_at is not null limit 1
$$;
revoke all on function public.user_for_email(text) from public, anon, authenticated;
grant execute on function public.user_for_email(text) to service_role;
