# Open questions and roadblocks

## Needs you

1. **DNS for overtimeleagues.com** (registered at Namecheap). The domain is attached to the Vercel project; `docs/DOMAIN.md` lists the records.
2. **Resend sign-in.** Friends cannot sign in until Supabase sends through Resend. Supabase's built-in sender only reaches its own team members.
3. **Try the payment links on real phones.** One tap each for PayPal, Venmo and Cash App, with your own account names.

## Decisions I made that you can change

| Decision                       | What I chose                                                                                | Where                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------- |
| Interceptions and lost fumbles | −2 each                                                                                     | `src/lib/scoring/rules.ts`              |
| Field goals                    | 3 under 40 yards, 4 from 40–49, 5 from 50–59, 6 from 60+                                    | same                                    |
| Missed kicks                   | −1 for an extra point, −1 for a field goal under 40                                         | same                                    |
| Defense                        | +1 forced fumble and +2 blocked kick, on top of last year's values                          | same                                    |
| Who can create leagues         | Only accounts you approve (`npm run grant:owner -- email`)                                  | `scripts/grant-owner.ts`                |
| Entries                        | One per person per league                                                                   | `entries` table                         |
| Recaps                         | Blitz Kensington. Automatic from templates, or hand-written with the `overtime-recap` skill | `src/lib/recap/`                        |
| Paid in time, recorded late    | The owner can still record it after kickoff, and it is logged                               | `recordPayment` in `src/app/actions.ts` |
| Prize split                    | Last year's: all to the winner up to $200, then 60/30/10                                    | `src/lib/scoring/standings.ts`          |

## Worth knowing

- Supabase pauses free projects after a week without activity. The scheduler keeps this one busy while the site is live. Both free project slots are now in use.
- Sleeper and ESPN publish these feeds without a formal agreement, so either could change. A failed fetch keeps the last good scores.
- The `VERCEL_TOKEN` in the Lab Rats `.env.local` no longer works. Your Vercel command-line sign-in does.
