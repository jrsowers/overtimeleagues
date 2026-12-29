/**
 * The practice roster Blitz fills in halfway through the builder tour. It keeps whoever the visitor
 * picked and stops one spot short, set up so one more player from the crowded team breaks the rules
 * and dropping any of that team's three can be put right with somebody from the team still missing.
 */
import { openSlot, type Pick, type PoolPlayer, type PoolTeam } from './validate'
import { MAX_PER_TEAM, POSITIONS, SLOTS, slotPosition, type Position } from '@/lib/season/config'

export interface TourPlayer extends PoolPlayer {
  season_points: number
  injury_status?: string | null
}
export interface TourPlan {
  picks: Pick[]
  /** Already at the limit, with a third player ready to add at `position`. */ crowd: string
  /** Nobody from here yet. */ missing: string
  /** The one open spot. */ position: Position
}

function attempt(
  start: Pick[],
  pool: TourPlayer[],
  teams: PoolTeam[],
  crowd: string,
  position: Position,
  healthy: boolean,
) {
  const byId = new Map(pool.map((p) => [p.player_id, p])),
    counts = new Map(teams.map((t) => [t.team, 0])),
    used = new Set(start.map((p) => p.player_id))
  for (const p of start) {
    const team = byId.get(p.player_id)!.team
    counts.set(team, counts.get(team)! + 1)
  }
  const missing = teams.findLast(
    (t) =>
      t.team !== crowd &&
      !counts.get(t.team) &&
      POSITIONS.every((pos) => pool.some((p) => p.team === t.team && p.position === pos)),
  )?.team
  const reserved = SLOTS.findLast((s) => slotPosition(s) === position && !start.some((p) => p.slot === s))
  if (!missing || !reserved) return null
  const picks = [...start],
    blocked = [{ slot: reserved, player_id: '' }]
  // How many players each team still owes, then the spots left over for a second from somebody else.
  const owed = (team: string) =>
    team === missing ? 0 : Math.max(0, (team === crowd ? MAX_PER_TEAM : 1) - counts.get(team)!)
  let spare = SLOTS.length - 1 - start.length - teams.reduce((n, t) => n + owed(t.team), 0)
  if (spare < 0) return null
  for (const p of [...pool].sort((a, b) => b.season_points - a.season_points)) {
    if (used.has(p.player_id) || (healthy && p.injury_status) || p.team === missing) continue
    const extra = !owed(p.team)
    if (extra && (!spare || counts.get(p.team)! >= MAX_PER_TEAM)) continue
    const slot = openSlot(p.position, [...picks, ...blocked])
    if (!slot) continue
    if (extra) spare--
    picks.push({ slot, player_id: p.player_id })
    used.add(p.player_id)
    counts.set(p.team, counts.get(p.team)! + 1)
  }
  const ready =
    picks.length === SLOTS.length - 1 &&
    pool.some((p) => p.team === crowd && p.position === position && !used.has(p.player_id))
  return ready ? { picks, crowd, missing, position } : null
}

export function planTour(picks: Pick[], pool: TourPlayer[], teams: PoolTeam[]): TourPlan | null {
  const mine = picks.map((p) => pool.find((x) => x.player_id === p.player_id)?.team).filter((t) => t !== undefined),
    twice = mine.find((t, i) => mine.indexOf(t) !== i)
  // The visitor's own favorite is the funniest team to overdo.
  // Injured players only when there's no other way: late in a season, a lot of people are listed.
  for (const healthy of [true, false])
    for (const crowd of new Set([twice ?? mine[0], ...teams.map((t) => t.team)]))
      for (const position of ['WR', 'RB', 'TE'] as const) {
        const plan = crowd && attempt(picks, pool, teams, crowd, position, healthy)
        if (plan) return plan
      }
  return picks.length ? planTour([], pool, teams) : null
}
