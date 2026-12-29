/**
 * Roster rules. Pure, and shared by the builder (instant feedback) and the
 * server (before it calls submit_roster, which enforces them again in SQL).
 */
import {
  MAX_PER_TEAM,
  MIN_PER_TEAM,
  POSITIONS,
  ROSTER_SHAPE,
  SLOTS,
  slotPosition,
  type Position,
} from '@/lib/season/config'

export interface Pick {
  slot: string
  player_id: string
}
export interface PoolPlayer {
  player_id: string
  full_name: string
  position: Position
  team: string
}
export interface PoolTeam {
  team: string
  name: string
}
export type TeamState = 'missing' | 'ok' | 'full' | 'over'
export interface TeamCheck {
  team: string
  name: string
  count: number
  state: TeamState
}

export interface RosterCheck {
  valid: boolean
  filled: number
  teams: TeamCheck[]
  positions: { position: Position; count: number; need: number }[]
  /** Plain-language things left to fix, most serious first. */
  issues: string[]
}

export function checkRoster(picks: Pick[], players: Map<string, PoolPlayer>, teams: PoolTeam[]): RosterCheck {
  const issues: string[] = []
  const counts = new Map(teams.map((t) => [t.team, 0]))
  const pos = new Map<Position, number>(POSITIONS.map((p) => [p, 0]))
  const slots = new Set<string>(),
    ids = new Set<string>()
  let structural = false

  for (const pick of picks) {
    const player = players.get(pick.player_id)
    if (
      !SLOTS.includes(pick.slot) ||
      slots.has(pick.slot) ||
      ids.has(pick.player_id) ||
      !player ||
      !counts.has(player.team)
    ) {
      structural = true
      continue
    }
    slots.add(pick.slot)
    ids.add(pick.player_id)
    if (slotPosition(pick.slot) !== player.position) {
      structural = true
      continue
    }
    counts.set(player.team, counts.get(player.team)! + 1)
    pos.set(player.position, pos.get(player.position)! + 1)
  }
  if (structural) issues.push('One of your picks is no longer available. Remove it and choose again.')

  const teamChecks: TeamCheck[] = teams.map((t) => {
    const count = counts.get(t.team)!
    const state: TeamState =
      count > MAX_PER_TEAM ? 'over' : count < MIN_PER_TEAM ? 'missing' : count === MAX_PER_TEAM ? 'full' : 'ok'
    return { ...t, count, state }
  })
  for (const t of teamChecks)
    if (t.state === 'over')
      issues.push(
        `Too many ${t.name} players: ${t.count} of ${MAX_PER_TEAM} allowed. Remove ${t.count - MAX_PER_TEAM}.`,
      )

  const filled = slots.size
  if (filled < SLOTS.length)
    issues.push(`${SLOTS.length - filled} roster ${SLOTS.length - filled === 1 ? 'spot' : 'spots'} still open.`)
  const missing = teamChecks.filter((t) => t.state === 'missing')
  if (missing.length)
    issues.push(`No player yet from ${missing.length === 1 ? `the ${missing[0].name}` : `${missing.length} teams`}.`)

  return {
    valid: issues.length === 0,
    filled,
    teams: teamChecks,
    issues,
    positions: POSITIONS.map((p) => ({ position: p, count: pos.get(p)!, need: ROSTER_SHAPE[p] })),
  }
}

export interface RosterTodo {
  /** Teams with too many players, who those players are and how many have to go. */
  over: { team: string; name: string; extra: number; players: PoolPlayer[] }[]
  /** Picks that are no longer in the pool. */
  gone: number
  open: { position: Position; count: number }[]
  missing: TeamCheck[]
  /** Players to drop from teams with two, when there are more teams left to cover than spots to do it with. */
  swaps: number
}
/** Everything between these picks and a legal roster, in the order it makes sense to fix. */
export function rosterTodo(picks: Pick[], players: Map<string, PoolPlayer>, teams: PoolTeam[]): RosterTodo {
  const check = checkRoster(picks, players, teams),
    over = check.teams
      .filter((t) => t.state === 'over')
      .map((t) => ({
        team: t.team,
        name: t.name,
        extra: t.count - MAX_PER_TEAM,
        players: picks.map((p) => players.get(p.player_id)).filter((p) => p?.team === t.team) as PoolPlayer[],
      })),
    open = check.positions
      .filter((p) => p.count < p.need)
      .map((p) => ({ position: p.position, count: p.need - p.count })),
    missing = check.teams.filter((t) => t.state === 'missing'),
    room = open.reduce((n, p) => n + p.count, 0) + over.reduce((n, t) => n + t.extra, 0)
  return {
    over,
    gone: picks.filter((p) => !players.has(p.player_id)).length,
    open,
    missing,
    swaps: Math.max(0, missing.length - room),
  }
}

/** First open slot for a position, or null when that position is full. */
export function openSlot(position: Position, picks: Pick[]): string | null {
  const used = new Set(picks.map((p) => p.slot))
  return SLOTS.find((s) => slotPosition(s) === position && !used.has(s)) ?? null
}
