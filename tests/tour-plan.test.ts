import { describe, expect, it } from 'vitest'
import { checkRoster, openSlot, type Pick, type PoolPlayer } from '@/lib/roster/validate'
import { planTour, type TourPlayer } from '@/lib/roster/tour-plan'
import season from './fixtures/season-2025.json'

const pool = season.players as unknown as TourPlayer[],
  teams = season.playoff_teams,
  players = new Map<string, PoolPlayer>(pool.map((p) => [p.player_id, p]))
const put = (picks: Pick[], p: TourPlayer) => [...picks, { slot: openSlot(p.position, picks)!, player_id: p.player_id }]

describe('planTour', () => {
  // Every pair of players 7 and 31 apart, so all teams and positions turn up in both places.
  const starts = [[], ...pool.flatMap((p, i) => [7, 31].map((n) => put(put([], p), pool[(i + n) % pool.length])))]
  it.each([['any two players', starts]])(
    'fills a roster around %s that breaks and mends the way the tour says',
    (_, all) => {
      for (const start of all) {
        const plan = planTour(start, pool, teams)!
        expect(plan.picks.slice(0, start.length)).toEqual(start)
        const check = (picks: Pick[]) => checkRoster(picks, players, teams),
          count = (picks: Pick[], team: string) => check(picks).teams.find((t) => t.team === team)!.count,
          filled = check(plan.picks)
        expect(filled.filled).toBe(15)
        expect(filled.teams.filter((t) => t.state === 'missing').map((t) => t.team)).toEqual([plan.missing])
        expect(filled.teams.some((t) => t.state === 'over')).toBe(false)
        expect(count(plan.picks, plan.crowd)).toBe(2)
        // The third player breaks it.
        const third = pool.find(
            (p) =>
              p.team === plan.crowd &&
              p.position === plan.position &&
              !plan.picks.some((x) => x.player_id === p.player_id),
          )!,
          broken = put(plan.picks, third)
        expect(
          check(broken)
            .teams.filter((t) => t.state === 'over')
            .map((t) => t.team),
        ).toEqual([plan.crowd])
        // Whichever of the three goes, somebody from the missing team makes it legal.
        for (const out of broken.filter((p) => players.get(p.player_id)!.team === plan.crowd)) {
          const left = broken.filter((p) => p !== out),
            spot = players.get(out.player_id)!.position,
            fix = pool.find((p) => p.team === plan.missing && p.position === spot)!
          expect(check(put(left, fix)).valid).toBe(true)
        }
      }
    },
  )
  it('still works when everyone is on the injury report', () => {
    const hurt = pool.map((p) => ({ ...p, injury_status: 'Questionable' }))
    expect(planTour([], hurt, teams)?.picks).toHaveLength(15)
  })
})
