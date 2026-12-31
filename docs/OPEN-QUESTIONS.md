# Open questions and roadblocks

## Needs you

1. **Try the payment links on real phones.** One tap each for PayPal, Venmo and Cash App, with your own account names.

2. **Keep the Mac awake on recap mornings.** The scheduled task `overtime-leagues-recaps` writes each recap at about 7 AM Eastern the morning after a round ends, and checks again at about 8. It only runs while the Claude app is open and the Mac is awake and online. In 2027 those mornings should be January 19, January 25, February 1 and February 15. If it misses one, the automatic recap is emailed instead, about 11 hours after the last game.

3. **Watch the email limit in the week of January 10.** Every new person needs one sign-in email, and the free plan sends 100 a day. If more than about 80 people could join in one day, upgrade Resend first. An upgrade also closes the one nuisance I couldn't fix for free: someone determined, on several internet connections, could use up the day's sign-in emails.

4. **Read `/privacy` and `/terms` before running ads.** I wrote both from what the code does, and no lawyer has seen them. Check three choices: the minimum age is 13, and 18 for running a league or paying an entry fee; you're named as the person who runs the site; and people can ask for their information to be deleted by email, which you'd do by hand.

5. **Ask Reddit about its gambling policy first.** It names fantasy sports, and your leagues can have entry fees.

## Decisions I made that you can change

| Decision                       | What I chose                                                                                     | Where                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Interceptions and lost fumbles | −2 each                                                                                          | `src/lib/scoring/rules.ts`              |
| Field goals                    | 3 under 40 yards, 4 from 40–49, 5 from 50–59, 6 from 60+                                         | same                                    |
| Missed kicks                   | −1 for an extra point, −1 for a field goal under 40                                              | same                                    |
| Defense                        | +1 forced fumble and +2 blocked kick, on top of last year's values                               | same                                    |
| Who can create leagues         | People you approve at `/admin`                                                                   | `createLeague` in `src/app/actions.ts`  |
| Five-league caps               | Five run and five played, counted separately, and they apply to you too                          | `guard_caps` in the newest migration    |
| League messages                | 3 a day per league, 60 emails a day across the site                                              | `src/lib/email/send-updates.ts`         |
| New leagues' updates           | Both automatic recaps and the League Manager's own messages                                      | `leagues.updates`                       |
| Full names                     | Joining asks for a first and last name, up to 40 characters                                      | `joinLeague` in `src/app/actions.ts`    |
| Entries                        | One per person per league                                                                        | `entries` table                         |
| Recaps                         | Blitz Kensington. Automatic from templates, or hand-written with the `overtime-recap` skill      | `src/lib/recap/`                        |
| League emails                  | On for everyone who joins, with a one-click way to stop                                          | `src/lib/email/send-recaps.ts`          |
| Paid in time, recorded late    | The owner can still record it after kickoff, and it is logged                                    | `recordPayment` in `src/app/actions.ts` |
| Prize split                    | Winner takes all, top three (60/30/10) or top five (45/25/15/10/5)                               | `src/lib/scoring/standings.ts`          |
| Fixing mistakes after lock     | Not possible for League Managers: no roster corrections and no score changes                     | `guard_started` in the newest migration |
| Invites                        | Shared from the League Manager’s own phone or email, or emailed one at a time from Manager Tools | `src/components/league/add-team.tsx`    |

## Worth knowing

- Supabase pauses free projects after a week without activity. The scheduler keeps this one busy while the site is live. Both free project slots are now in use.
- The free email plan sends 100 a day and 3,000 a month, sign-in emails included. League messages stop at 60 a day and finish the next day. Past the limit, recap emails wait and finish the next day, but sign-in emails would fail. Around 60 people across all leagues is comfortable.
- Sleeper and ESPN publish these feeds without a formal agreement, so either could change. A failed fetch keeps the last good scores.
- The `VERCEL_TOKEN` in the Lab Rats `.env.local` no longer works. Your Vercel command-line sign-in does.
