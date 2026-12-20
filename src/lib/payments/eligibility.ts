/**
 * The rule: in a league with an entry fee, a team counts only if its payment is
 * recorded before the first Wild Card kickoff. One definition, used by the
 * leaderboard, the recaps and every screen that explains it.
 */
interface SeasonClock {
  first_kickoff: string | null
  teams_set_at: string | null
}
/** Real kickoff times exist only once the field is set. */
export const paymentsClosed = (s: SeasonClock, now = Date.now()) =>
  s.first_kickoff !== null && s.teams_set_at !== null && now >= new Date(s.first_kickoff).getTime()

export const isEligible = (
  league: { entry_fee_cents: number },
  season: SeasonClock,
  entry: { paid: boolean },
  now = Date.now(),
) => league.entry_fee_cents === 0 || entry.paid || !paymentsClosed(season, now)
