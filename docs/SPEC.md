# How Overtime Leagues works

## The game

- A league covers one NFL postseason. Someone the Super Admin has approved creates one and becomes its League Manager, with or without a team of their own. One person can run five leagues a season and play in five. People join with an invite link, which their League Manager shares or emails to them, and build one roster each.
- One account can run and play in any number of leagues, and moves between them from the league name in the menu.
- **Roster:** 2 QB, 4 RB, 4 WR, 2 TE, 2 K, 2 team defenses. At least one player from each of the 14 playoff teams, at most two from any.
- No draft. Any number of teams can pick the same player. No trades, waivers or replacements.
- Rosters lock one hour before the first Wild Card kickoff. Until then they can change freely and nobody else can see them. After that nobody can change them, the League Manager included.
- Points add up over four rounds. Highest total after the Super Bowl wins.
- **Ties:** highest Super Bowl score, then most players who took the field in the Super Bowl, then split the prize.
- **Prizes:** the League Manager picks Winner Takes All, Top Three Finishers (60/30/10) or Top Five Finishers (45/25/15/10/5). A new league starts on winner takes all if its expected pot is $200 or less, and top three above that. League Settings shows the amounts for a full league.
- **No payment, no points.** In a league with a fee, a team counts only if the owner has recorded its payment by the first kickoff. Players must accept this to join, and see it on the payment page and above their roster. An owner who was paid in time but recorded it late can still add it, and the leaderboard says so.
- The site shows every way to pay in one place but never handles money. See `PAYMENTS.md`.
- Scoring values: `src/lib/scoring/rules.ts`, shown at `/rules`.

## Season timeline

1. **Before the field is set:** people can start leagues, invite others and join, but not build a roster. The dashboard, league page and Your Roster say so in the owner's words (`SeedsNotice`) and link to the demo league, where the builder works with last year's playoffs and saves nothing.
2. **Field set:** when ESPN's seeds and its published Wild Card matchups name the same 14 teams, the sync loads teams and players and the roster builder opens.
3. **Lock:** an hour before first kickoff. No lock exists until ESPN confirms real kickoff times, because it shows midnight placeholders first.
4. **Each round:** live scores, a one-time intro on the first visit (from the second round it continues into the standings scramble), and a recap about eight hours after the last game.
5. **After the Super Bowl:** the League Manager waits for stat corrections, then marks the standings final.

## The leaderboard

- This week's NFL games sit on top. Each tile has the date and time, with the stadium and city on one line below. Its top right corner is blank before kickoff, then shows the quarter and time left, then FINAL. On a phone the tiles swipe sideways. They move to the next round with the league.
- Each game also shows the favorite, over/under and money line, from DraftKings by way of ESPN's schedule. The owner does not want the source named on screen. They refresh with the schedule and freeze at kickoff.
- Each row reads rank, mascot, team and manager, then how far the team moved. Trophies for the top three appear only once the Super Bowl is final.
- Every column sorts both ways. By total, the order is the real standings, tiebreakers included.
- **Bold** marks a round's top three scores. Everyone level with third place is bold too, and a zero never is (`topThreeCut`).
- **Players Left** is how many of a team's 16 still have an NFL team in the playoffs, right now. It drops as soon as a game goes final.
- Each team wears its own pair of helmet and leg colors, dealt from 25 colors as teams join and kept for good, on the leaderboard (before and after kickoff) and in the scramble (`src/lib/mascots.ts`). If a team is removed, the next one to join gets its colors. The first 25 match head to toe; after that the helmets come around again on other legs, so no two of the 50 look alike. No league goes past 50 teams.
- Injury statuses show in the roster builder and on rosters as Sleeper reports them (`src/lib/season/injury.ts`).

## Starting a league

- Anyone can ask at `/start`. The form covers who they are (name, email, an example of credibility, how they heard) and the league (name, 4 to 50 teams, free, paid or unsure, expected fee, ways to pay, and their team if they're playing). They check every answer before it's sent.
- They're emailed a copy of their answers right away (at most twenty a day across the site, since anyone can type any address).
- Emails about an application come from James at `james@overtimeleagues.com`, with a P.S. asking for feedback. Replies reach the owner's inbox through ImprovMX.
- Approval creates the league from those answers, with the number of teams as its limit. It waits for the person's first sign-in if they have no account yet. An unsure league starts with the fee they gave, or free if they gave none.
- Someone already approved uses the same page to create another league straight away.
- The Super Admin is emailed the whole request, with links to approve or deny it without signing in. The same choice is at `/admin`. Approval belongs to the email address.
- Either answer is emailed to the person, and someone denied can ask again. Removing someone's approval stops new leagues and messages, and leaves their leagues running.
- The Super Admin can open any league and do what its League Manager can, under the same locks. Neither sees a roster before lock.

## Pages

- Anyone can send feedback at `/feedback`, linked from the dashboard and every league's menu. It's emailed to `team@overtimeleagues.com` (at most twenty a day across the site) with the sender's address as the reply address, and isn't stored. Replies to recaps, and to messages the Super Admin sends, go there too.
- **The demo** is one page: The Replay League's roster builder, with the previous year's playoffs. It needs no account and saves nothing. `NEXT_PUBLIC_DEMO_URL` is its address (`src/lib/demo.ts`). The other menu items show greyed out with a lock and do nothing; the owner wants people to practice there, not explore. Every `/l/demo` address leads to it, and anything else on that site goes to the main one. With no address set, as in development, the whole replay is at `/l/demo`. Each year, once the season is over, reload it with `npm run seed:demo` after changing its year.
- The homepage is public and the same for everyone, with buttons to start a league and to sign in. A signed-in person's leagues are at `/dashboard`.

## Running a league

- **Manager Tools** (`/l/[slug]/tools`) is for the day to day: Invite People, Teams And Payments, Message The League, Announcement, Recap Notes, League Log, closing the league and deleting it.
- **League Settings** (`/l/[slug]/settings`) holds only League Name (with the earlier roster deadline, once there is one to set), Who Can Join (a maximum from 10 to 50, by fives), Entry Fee And Prizes, How Players Pay You, and Weekly Updates. The owner chose these. A league keeps the exact number of teams from its request until its manager picks another. There is no switch to stop people joining: the link works until the league is full or rosters lock, and a new link replaces an old one.
- **Add New Team**, in Manager Tools, emails one person the invite link, with replies going to the League Manager. A person gets two a day at most, a manager can send twenty, and the site thirty, because they share the daily email allowance with sign-in emails.
- `/example-update` shows the demo league's Divisional recap, linked from Weekly Updates in League Settings.
- Only that league's manager and the Super Admin see either one. The demo's menu shows League Settings locked, and leaves Manager Tools out.

## Weekly updates

- Each League Manager chooses automatic recaps only, their own messages only, or both (the default). It can change at any time.
- A message has a subject and plain text. It stays on the league's updates page and is emailed to everyone with a team who hasn't turned league emails off. Three a day per league. Past the site's daily email limit, leagues take turns and the rest go out over the next days, up to seven.
- Replies go to the League Manager's own address. League Managers never see participants' addresses.
- Every participant has a name and an email address, because joining asks for a name and signing in needs an email.

## Recap emails

- Every recap is emailed to each person with a team in the league, from Blitz at `recaps@overtimeleagues.com`. The subject is the headline, written like a news story ("Josh Allen carries James to the top, and crushes John's dreams"), and the preview is the summary. The round is in the byline.
- It is the full recap in words and lists, with a link to the recap page near the top. Standings show the top three and link to the leaderboard.
- An automatic recap waits three hours, so a hand-written one can take its place. Sending runs from 8 AM to 9 PM Eastern.
- Anyone can stop them from the link in the email, their mail app's unsubscribe button, or the switch on the Weekly Recaps page.

## Data

| What                            | Source  | How often                                                                                                              |
| ------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| Seeds, schedule, stadiums, odds | ESPN    | Every minute around games, every 30 minutes otherwise in January and February, every 12 hours before that              |
| Player stats                    | Sleeper | Every minute from kickoff until 45 minutes after the final whistle, then in the routine refresh to pick up corrections |
| Players, injuries, season stats | Sleeper | Routine refresh                                                                                                        |

ESPN postseason week 4 is the Pro Bowl, so the Super Bowl is ESPN week 5 and Sleeper week 4. ESPN writes Washington as WSH; the app uses WAS. The database scheduler calls `/api/cron/sync` every minute and the app decides whether anything is due. A failed fetch leaves the last good scores in place.

The scoring engine reproduces all 174 distinct player scores from the league's real 2025 scoreboard when run with that season's rules (`tests/rules.test.ts`).

### Why Sleeper for player stats

`scripts/source-latency.py` recorded four free sources through two live games on December 19, 2026 (SEA at PHI and CHI at BUF). Delay is measured from whichever source showed a stat first. `scripts/latency-report.py` makes the table.

| Source           | Checked every | Typical delay  | 90% within | Slowest |
| ---------------- | ------------- | -------------- | ---------- | ------- |
| ESPN box score   | 15 s          | 0 s            | 16 s       | 83 s    |
| ESPN Fantasy     | 30 s          | 0 s            | 18 s       | 70 s    |
| Sleeper          | 20 s          | 20 s           | 44 s       | 328 s   |
| FantasyData page | 120 s         | After the game | -          | -       |

All four agreed on every final stat compared (105 values across ten basic passing, rushing, receiving and kicking stats). FantasyData's free page showed nothing until 35 to 60 minutes after each game. Defense, fumbles, two-point conversions and field goal distance were not compared.

Sleeper stays the source. The sync runs once a minute, so most of ESPN's 20-second lead would be lost, and ESPN's box score has no blocked kicks, forced fumbles, safeties, two-point conversions or distance for each field goal, all of which score here. Sleeper has them all, under the player IDs the app already uses.

## Security

- Sign-in is an emailed link or code, with no passwords. The link opens a page with a button, because mail scanners open links and would use them up.
- The public database key can read nothing. Row-level security is on everywhere, with no policies and no grants.
- `submit_roster` in the database enforces ownership, the deadline and every roster rule in one transaction.
- Outsiders get the same "not found" page for a private league as for one that does not exist.
- When a league starts, triggers in the database refuse any change to its rosters, teams or settings.
- Joining happens in one database step, so a league can't overfill and a removed person can't reuse the link.
- Sign-in emails, codes, league requests and league creation are limited per visitor. Visitors are stored as a keyed hash, never an address.
- The session cookie can't be read by scripts, and the site only runs its own scripts.
