-- Regular season totals shown beside each player in the roster builder.
alter table public.players add column season_stats jsonb not null default '{}';
