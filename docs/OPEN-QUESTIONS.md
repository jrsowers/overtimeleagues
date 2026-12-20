# Open questions and roadblocks

## Needs you

1. **Email sender.** Supabase's built-in sender only reaches members of the Supabase team, about 2 emails an hour, and won't allow a custom design. Friends cannot sign in until a real sender (such as Resend) and a domain are connected.
   Then: add the SMTP details in Supabase, and run `scripts/configure-auth.sh https://your-domain` to apply the branded email with its 6-digit code.
2. **Domain.** Which name, and where it is registered.
3. **Automatic deploys.** The site is live at https://overtimeleagues.vercel.app. To have every push deploy itself, install Vercel's GitHub app on the `jrsowers` account for this repository (https://github.com/apps/vercel), then run `npx vercel git connect`. Until then, deploy with `npx vercel deploy --prod`.
4. **Payment methods.** LeagueSafe is the one built for league dues. Still to confirm on their site: that it will take a new league with a January deadline, and the current fees. Decide whether you also want to offer Venmo and PayPal, whose rules restrict entry fees with prizes. Details in `PAYMENTS.md`.
5. **Try the payment links on real phones.** One tap each for Venmo, PayPal and Cash App, with your own account names.

## Decisions I made that you can change

| Decision                       | What I chose                                                                            | Where                                   |
| ------------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------- |
| Interceptions and lost fumbles | −2 each                                                                                 | `src/lib/scoring/rules.ts`              |
| Field goals                    | 3 under 40 yards, 4 from 40–49, 5 from 50–59, 6 from 60+                                | same                                    |
| Missed kicks                   | −1 for an extra point, −1 for a field goal under 40                                     | same                                    |
| Defense                        | +1 forced fumble and +2 blocked kick, on top of last year's values                      | same                                    |
| Who can create leagues         | Only accounts you approve (`npm run grant:owner -- email`)                              | `scripts/grant-owner.ts`                |
| Entries                        | One per person per league                                                               | `entries` table                         |
| Recaps                         | Rex Mahogany. Automatic from templates, or hand-written with the `overtime-recap` skill | `src/lib/recap/`                        |
| Paid in time, recorded late    | The owner can still record it after kickoff, and it is logged                           | `recordPayment` in `src/app/actions.ts` |
| Prize split                    | Last year's: all to the winner up to $200, then 60/30/10                                | `src/lib/scoring/standings.ts`          |

## Worth knowing

- Supabase pauses free projects after a week without activity. The scheduler keeps this one busy while the site is live. Both free project slots are now in use.
- Sleeper and ESPN publish these feeds without a formal agreement, so either could change. A failed fetch keeps the last good scores.
- The `VERCEL_TOKEN` in the Lab Rats `.env.local` no longer works. Your Vercel command-line sign-in does.
