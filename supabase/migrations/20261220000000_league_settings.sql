-- League settings the commissioner controls, and who wrote each recap.
alter table public.leagues
  add column announcement text check (char_length(announcement) <= 500),
  add column joining_open boolean not null default true,
  add column max_teams smallint check (max_teams between 2 and 200),
  -- Percent of the pot for 1st, 2nd, 3rd... Null follows the house rule (src/lib/scoring/standings.ts).
  add column prize_split smallint[] check (
    prize_split is null or (cardinality(prize_split) between 1 and 10 and 0 < all (prize_split))
  ),
  -- Where to send the entry fee: [{"type": "venmo", "value": "handle"}]. Checked in src/lib/payments/methods.ts.
  add column payment_methods jsonb not null default '[]' check (jsonb_typeof(payment_methods) = 'array');

-- The app never moves money. The commissioner records what arrived, and how.
-- A player can say they have paid, which tells the commissioner where to look but counts for nothing by itself.
alter table public.entries
  add column paid_at timestamptz,
  add column paid_via text check (char_length(paid_via) <= 30),
  add column paid_note text check (char_length(paid_note) <= 200),
  add column claimed_at timestamptz,
  add column claimed_via text check (char_length(claimed_via) <= 30);

-- 'auto' recaps may be rewritten from the numbers. 'written' ones are never overwritten.
alter table public.recaps
  add column source text not null default 'auto' check (source in ('auto', 'written'));
