-- Where each game is played, and who the bookmakers like. Both come with the ESPN schedule.
alter table public.games
  add column venue text,
  -- "Green Bay, WI"
  add column venue_city text,
  -- {"favorite": "GB", "spread": 13.5, "over_under": 44.5, "home_ml": -990, "away_ml": 660, "source": "DraftKings"}
  add column odds jsonb check (jsonb_typeof(odds) = 'object');
