/** Sorting and highlighting for the leaderboard table. Pure. */
import type { BoardRow } from './board'

export type LeaderRow = Pick<
  BoardRow,
  | 'id'
  | 'team_name'
  | 'manager_name'
  | 'mascot'
  | 'rank'
  | 'tied'
  | 'previousRank'
  | 'rounds'
  | 'total'
  | 'remaining'
  | 'playing'
>
/** Drops the rosters, which the table never shows. */
export const leaderRow = (r: BoardRow): LeaderRow => ({
  id: r.id,
  team_name: r.team_name,
  manager_name: r.manager_name,
  mascot: r.mascot,
  rank: r.rank,
  tied: r.tied,
  previousRank: r.previousRank,
  rounds: r.rounds,
  total: r.total,
  remaining: r.remaining,
  playing: r.playing,
})

export type SortKey = 1 | 2 | 3 | 4 | 'left' | 'total'
export interface Sort {
  key: SortKey
  high: boolean
}
const value = (r: LeaderRow, k: SortKey) => (k === 'left' ? r.remaining : k === 'total' ? r.total : r.rounds[k - 1])

/** By total, a tie is settled the way the standings settled it. Anywhere else, equal teams stay in standings order. */
export function sortRows(rows: LeaderRow[], { key, high }: Sort): LeaderRow[] {
  const down = high ? -1 : 1
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) =>
      key === 'total' ? (high ? a.i - b.i : b.i - a.i) : down * (value(a.r, key) - value(b.r, key)) || a.i - b.i,
    )
    .map((x) => x.r)
}

/** The score that makes a round's top three. Everyone level with third place makes it too; zero never does. */
export function topThreeCut(scores: number[]): number {
  const high = scores.filter((s) => s > 0).sort((a, b) => b - a)
  return high[Math.min(2, high.length - 1)] ?? Infinity
}
