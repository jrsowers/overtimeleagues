-- The Super Admin can approve or deny a request from the email about it, without signing in.
alter table public.league_requests
  -- The key in those links. Every new or changed request gets a new one, so a link only
  -- ever decides the request its email described, and only while that request is waiting.
  add column review_token uuid not null unique default gen_random_uuid(),
  -- They were approved or denied, and the email telling them so didn't send.
  add column email_failed boolean not null default false,
  drop column notified_at;
