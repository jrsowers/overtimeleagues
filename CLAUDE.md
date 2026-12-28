# Overtime Leagues

Postseason fantasy football. Read `docs/SPEC.md` for the rules and `docs/OPEN-QUESTIONS.md` for what is undecided. This app is separate from The Lab Rats: share ideas, never code paths, databases or keys.

## Rules that matter

- **Never use the Supabase MCP tools (`mcp__supabase__*`).** They are signed in to a different account. Use the Supabase CLI, and check `supabase/.temp/project-ref` before any push.
- **`/` is the public homepage for everyone, signed in or not.** Each person's leagues are at `/dashboard`, where signing in lands.
- Buttons (`.btn`) are always in capitals, set in CSS. Write their labels in Title Case. Orange buttons have white text, by the owner's choice.
- The homepage's intro video (`src/components/intro-video.tsx`, files in `public/video`) downloads and plays only when someone clicks Watch How It Works. It's made in the separate `Overtime Leagues Video` folder beside this one. It shows rules and point values, so if those change, the video needs making again. Every new copy stays in this repository's history for good, so commit only finished ones, around 8 MB each.
- **This repository is public.** No secrets, no real participants' names, emails or payment details, including in fixtures.
- The browser never queries the database. Reads go through `src/lib/data`, writes through `src/app/actions.ts`, and both check who is asking.
- **The site never holds money.** It shows the owner's payment links, and only the owner can record a payment. In a league with a fee, a team with no recorded payment at kickoff is left off the board (`src/lib/payments/eligibility.ts`). Cash sharing apps only (PayPal, Venmo, Zelle, Cash App): LeagueSafe and Stripe are out by the owner's choice. See `docs/PAYMENTS.md`.
- On screen, the person running a league is the **League Manager**, never the commissioner.
- **No roster building until the playoff seeds are locked in.** The builder opens by itself when the sync sets the field (`teams_set_at` and `first_kickoff`); never set those by hand to open it early. Until then `SeedsNotice` points people to the demo league. Link to the demo only through `DEMO_HREF`.
- Rosters are private until lock, including from the commissioner. `getBoard` returns nothing before then; keep it that way.
- **Nothing changes after a league starts.** At lock, rosters, teams and every setting freeze for everyone, League Manager included. The app checks first and the `guard_started` triggers have the last word. A recorded payment can't be taken back after lock either, because rosters are public by then. Allowed afterward: announcements, recap notes, recording a payment that arrived in time (shown on the leaderboard), and marking the standings final. There is no roster correction or score adjustment tool, on purpose; `score_adjustments` is only for the site owner fixing a wrong feed by hand.
- **Starting a league takes approval.** People ask at `/start` (`league_requests`, keyed by email) and the Super Admin decides at `/admin`, or from the links in the email about it (`/request/[token]`). Opening a link decides nothing, because mail scanners open links; `review_token` changes with every new or edited request and works only while it's waiting. Never set a Reply-To on that email: a reply would hand the applicant the links. The applicant's own copy (`receivedEmail`) must never carry the token either. The owner wrote the approved and denied emails word for word. `getMyRequest` never selects the token, because its answer reaches the applicant's browser. Approval turns the request into its league once (`setUpLeague`, held by `set_up_at`): at once if the address has a signed-in account, otherwise when its owner first signs in. The form asks which payment kinds they take, never usernames. One person can run five leagues and play in five a season, counted separately; `guard_caps` in SQL holds the line and `src/lib/limits.ts` words it.
- **Super Admin** is `profiles.is_super_admin`, set only by `npm run super-admin -- <email> on|off`. Never add a page, form or action that sets it. The Super Admin can open and manage any real league under the same locks, and never sees a roster before lock. Everyone else gets a 404 from `/admin`; every new read or action there starts with `requireSuperAdmin`.
- **League Managers can message their league** (`sendMessage`, `src/lib/email/send-updates.ts`): plain text, 3 a day per league, and at most 60 message emails a day across the site (`DAILY_MESSAGE_EMAILS`) so sign-in emails survive on the free Resend plan. Keep every send behind `claim_update_emails`, which holds the limit and shares it between leagues. Never show League Managers a participant's address; replies go to the manager.
- `leagues.updates` is `auto`, `manual` or `both`, and can change at any time, even after lock. Manual leagues get no recaps on the site or by email.
- People join only through `join_league` in SQL. Removing someone blocks them until the League Manager makes a new link.
- League Managers share the invite link themselves, or email it to one address at a time with Add New Team (`sendInvite`; the owner asked for it). It's the only way a manager can make the site write to a stranger, so keep the approval check and the caps in `src/lib/limits.ts`: they protect our domain and the sign-in email allowance. Never store the address.
- Every exported function in `src/app/actions.ts` can be called by anyone with any input. New public forms go through `tooMany` (`src/lib/rate-limit.ts`), and names through `cleanLine`.
- The `signups` table is left over from the homepage email form, which the owner removed. Nothing reads or writes it.
- Roster rules live in two places on purpose: `src/lib/roster/validate.ts` (instant feedback) and `submit_roster` in SQL (the authority). Change them together.
- Scoring lives in `src/lib/scoring/rules.ts`, which also renders the rules page. Never restate a point value elsewhere.
- The host is **Blitz Kensington**, chosen by the owner. Never rename him or change his portraits. His name is set in `src/content/host.ts`; code reads it from there.
- Blitz writes the recaps. `generate.ts` writes one from templates after each round; the `overtime-recap` skill writes a better one over it, and the automatic writer never replaces a hand-written one. Jokes are about picks, never people, and managers never get a pronoun.
- Recap text allows only `**bold**` and `*italic*` (`src/lib/recap/rich.ts`). Team and manager names go through `literal()` first, so an asterisk in a name cannot start bold text.
- Recaps are emailed from the ROUTINE sync (`src/lib/email/send-recaps.ts`): automatic ones after three hours, hand-written ones at once, 8 AM to 9 PM Eastern, never more than 72 hours late. `claim_recap_emails` in SQL is what stops double sends; keep every send behind it. Emails stay words and lists: no tables, no pictures. The owner asked for that.
- The opt-out link carries `entries.email_token`. Opening it must change nothing, because mail scanners open links. Never show a token to anyone but its owner. It can only turn emails off: a reply to a league message quotes it to the League Manager, so turning them on takes the signed-in owner.
- Stadiums and odds come free with ESPN's schedule, which drops a game's odds at kickoff, so `syncGames` keeps the last ones. Odds are display only and may never fail a sync.
- The owner chose Claude as the recap writer, with no outside AI company. Use the `overtime-recap` skill. A scheduled task on the owner's Mac, `overtime-leagues-recaps`, does it on Monday and Tuesday mornings in January and February; `npm run recap:due` tells it what is waiting, and lists only leagues the Super Admin switched to Claude at `/admin` (`leagues.hand_recaps`; the Super Admin's own leagues start that way). Strangers' leagues keep the automatic recap, so nobody can queue up AI work or feed it text.
- Trophies appear on the leaderboard only once the Super Bowl is final.
- In a shutout Sleeper leaves `pts_allow` out and sends only `pts_allow_0`. `parseStats` fills in the zero; without it a defense loses its 10 points.
- Season stats in the roster builder use the league's own scoring (`src/lib/scoring/season.ts`). A defense's season is paid per game from how many games landed in each points-allowed band, never from the season total.
- The standings scramble must end on the true standings. Everything before that is theater (`src/lib/shuffle/choreograph.ts`).
- A team keeps its helmet and leg colors everywhere, and no two teams in a league match. Colors come from joining order across every entry (`dealMascots`), never from rank or list position.
- The logo in the sign-in email is `public/brand/email-header.png`, made by `npm run brand`. After changing the email, run `scripts/configure-auth.sh` with the Resend key.
- Every schema change is a migration. Every sync write is an upsert, and a provider failure keeps the last good data.
- Read `node_modules/next/dist/docs/` before writing Next.js code.

## Commands

`npm run dev` (port 3100) · `npm test` · `npm run typecheck` · `npm run lint` · `npm run test:e2e` (production build against a local Supabase stand-in; also checks every page at five widths) · `npm run verify:rls` · `npm run sync` · `npm run seed:demo` · `npm run super-admin` · `npm run recap:gather` and `npm run recap:save` (see the `overtime-recap` skill)

## Hosting

Live at https://overtimeleagues.com (Vercel project `overtimeleagues`; `www` forwards to it, and overtimeleagues.vercel.app still works). Every push to `main` deploys itself. Git pushes as `jrsowers` over SSH; the `gh` command is signed in to a client account, so never use it here. When the domain changes: update `NEXT_PUBLIC_APP_URL` in Vercel, run `scripts/configure-auth.sh`, and update `sync_endpoint_url` in the database vault.
