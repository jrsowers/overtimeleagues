/** Turns rosters, stats and games into a leaderboard. Pure, so the demo, live leagues and tests share one path. */
import { SLOTS, slotPosition, type Position } from '@/lib/season/config'
import { eliminations, teamStatus, type GameRow, type TeamStatus } from '@/lib/season/status'
import { rankEntries, type Standing } from './standings'

export interface BoardPlayer {
  player_id: string
  full_name: string
  position: string
  team: string
  injury_status: string | null
  season_points: number | null
}
export interface BoardEntry {
  id: string
  team_name: string
  manager_name: string
  /** Place in the joining order, which decides the character's colors. */ mascot?: number
}
export interface BoardInput {
  entries: BoardEntry[]
  picks: { entry_id: string; slot: string; player_id: string }[]
  players: BoardPlayer[]
  stats: { round: number; player_id: string; points: number; appeared: boolean }[]
  adjustments: { entry_id: string; round: number; points: number }[]
  games: GameRow[]
  teams: { team: string; has_bye: boolean }[]
  round: number
}
export interface RosterLine {
  slot: string
  player_id: string
  name: string
  position: Position
  team: string
  injury: string | null
  rounds: (number | null)[]
  total: number
  status: TeamStatus
  appearedInSuperBowl: boolean
}
export interface BoardRow extends Standing {
  team_name: string
  manager_name: string
  mascot: number
  roster: RosterLine[]
  remaining: number
  playing: number
  adjustments: number
  previousRank: number | null
  /** Regular-season points of everyone on the roster: how good it looked before a game was played. */
  onPaper: number
}

const c = (n: number) => Math.round(n * 100)
export function buildBoard(i: BoardInput): BoardRow[] {
  const players = new Map(i.players.map((p) => [p.player_id, p]))
  const stats = new Map(i.stats.map((s) => [`${s.round}:${s.player_id}`, s]))
  const bye = new Map(i.teams.map((t) => [t.team, t.has_bye])),
    out = eliminations(i.games)
  const rosters = new Map<string, RosterLine[]>()
  for (const p of i.picks) {
    const pl = players.get(p.player_id)
    if (!pl) continue
    const rounds = [1, 2, 3, 4].map((r) => stats.get(`${r}:${p.player_id}`)?.points ?? null)
    const line: RosterLine = {
      slot: p.slot,
      player_id: p.player_id,
      name: pl.position === 'DEF' ? `${pl.full_name} D/ST` : pl.full_name,
      position: slotPosition(p.slot),
      team: pl.team,
      injury: pl.injury_status,
      rounds,
      total: rounds.reduce<number>((t, r) => t + c(r ?? 0), 0) / 100,
      status: teamStatus(pl.team, i.round, i.games, bye.get(pl.team) ?? false),
      appearedInSuperBowl: stats.get(`4:${p.player_id}`)?.appeared ?? false,
    }
    rosters.set(p.entry_id, [...(rosters.get(p.entry_id) ?? []), line])
  }
  const scored = i.entries.map((e) => {
    const roster = (rosters.get(e.id) ?? []).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
    const adj = i.adjustments.filter((a) => a.entry_id === e.id)
    const rounds = [1, 2, 3, 4].map(
      (r) =>
        (roster.reduce((t, p) => t + c(p.rounds[r - 1] ?? 0), 0) +
          adj.filter((a) => a.round === r).reduce((t, a) => t + c(a.points), 0)) /
        100,
    ) as [number, number, number, number]
    return {
      e,
      roster,
      rounds,
      adjustments: adj.reduce((t, a) => t + c(a.points), 0) / 100,
      superBowlActive: roster.filter((p) => p.appearedInSuperBowl).length,
    }
  })
  const before =
    i.round > 1
      ? new Map(
          rankEntries(
            scored.map((s) => ({
              id: s.e.id,
              superBowlActive: 0,
              rounds: s.rounds.map((x, r) => (r + 1 < i.round ? x : 0)) as [number, number, number, number],
            })),
          ).map((r) => [r.id, r.rank]),
        )
      : null
  const by = new Map(scored.map((s) => [s.e.id, s]))
  return rankEntries(scored.map((s) => ({ id: s.e.id, rounds: s.rounds, superBowlActive: s.superBowlActive }))).map(
    (st) => {
      const s = by.get(st.id)!
      return {
        ...st,
        team_name: s.e.team_name,
        manager_name: s.e.manager_name,
        mascot: s.e.mascot ?? 0,
        roster: s.roster,
        adjustments: s.adjustments,
        previousRank: before?.get(st.id) ?? null,
        remaining: s.roster.filter((p) => !out.has(p.team)).length,
        onPaper: s.roster.reduce((t, p) => t + (players.get(p.player_id)?.season_points ?? 0), 0),
        playing: s.roster.filter((p) => p.status === 'playing').length,
      }
    },
  )
}

/** How often each player was drafted, most popular first. */
export function popularity(board: BoardRow[]) {
  const m = new Map<
    string,
    { player_id: string; name: string; position: string; team: string; total: number; count: number }
  >()
  for (const r of board)
    for (const p of r.roster) {
      const x = m.get(p.player_id)
      if (x) x.count++
      else
        m.set(p.player_id, {
          player_id: p.player_id,
          name: p.name,
          position: p.position,
          team: p.team,
          total: p.total,
          count: 1,
        })
    }
  const n = board.filter((r) => r.roster.length).length || 1
  return [...m.values()]
    .map((x) => ({ ...x, share: x.count / n }))
    .sort((a, b) => b.count - a.count || b.total - a.total || a.name.localeCompare(b.name))
}
