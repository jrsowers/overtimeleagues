-- Every team gets its helmet character the moment it joins, and keeps it. It used to be worked
-- out from the joining order, so removing one team changed everyone who joined after it.
-- src/lib/mascots.ts turns the number into colors.
alter table public.entries add column mascot smallint not null default 0;
-- The same characters teams already wear.
update public.entries e set mascot = o.n
from (select id, row_number() over (partition by league_id order by created_at, id) - 1 as n from public.entries) o
where o.id = e.id;
create unique index entries_mascot on public.entries (league_id, mascot);

/** The lowest number nobody in the league has. Numbers stay under the 50-team limit, so no two teams ever match. */
create function public.deal_mascot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select min(n) into new.mascot from generate_series(0, 999) n
  where not exists (select 1 from public.entries where league_id = new.league_id and mascot = n);
  return new;
end $$;
create trigger entries_mascot before insert on public.entries
  for each row execute function public.deal_mascot();
revoke all on function public.deal_mascot() from public, anon, authenticated;
