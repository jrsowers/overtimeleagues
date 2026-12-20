/** Regular season totals for the roster builder. Same point values as the league, applied to a whole season at once. */
import type { Position } from '@/lib/season/config'
import { OVERTIME, scorePlayer, STAT_KEYS, type Stats } from './rules'

const ALLOWED = OVERTIME.pointsAllowed
/** Everything kept from a season line: what scoring reads, games by points allowed, and what the builder shows. */
export const SEASON_KEYS = [...STAT_KEYS, ...ALLOWED.map((b) => b.games), 'gp', 'rec_tgt', 'fga', 'xpa']

const n = (s: Stats, k: string) => s[k] ?? 0
/** A season's points allowed is not one game's, so a defense is paid per game from how many landed in each band. */
export function scoreSeason(position: Position, stats: Stats) {
  const rest = scorePlayer(position, { ...stats, pts_allow: undefined })
  if (position !== 'DEF') return rest
  return Math.round((rest + ALLOWED.reduce((t, b) => t + n(stats, b.games) * b.points, 0)) * 100) / 100
}

interface Column {
  label: string
  /** Spoken in place of an abbreviation. */ full: string
  value: (s: Stats) => string
}
const whole = (x: number) => Math.round(x).toLocaleString('en-US')
const col = (label: string, full: string, ...keys: string[]): Column => ({
  label,
  full,
  value: (s) => whole(keys.reduce((t, k) => t + n(s, k), 0)),
})
const RUSHING = [col('Rush yds', 'Rushing yards', 'rush_yd'), col('Rush TD', 'Rushing touchdowns', 'rush_td')]
const RECEIVING = [
  col('Rec', 'Receptions', 'rec'),
  col('Rec yds', 'Receiving yards', 'rec_yd'),
  col('Rec TD', 'Receiving touchdowns', 'rec_td'),
]
const TARGETS = col('Targets', 'Targets', 'rec_tgt')
export const SEASON_COLUMNS: Record<Position, Column[]> = {
  QB: [
    col('Pass yds', 'Passing yards', 'pass_yd'),
    col('Pass TD', 'Passing touchdowns', 'pass_td'),
    col('INT', 'Interceptions thrown', 'pass_int'),
    ...RUSHING,
  ],
  RB: [...RUSHING, ...RECEIVING],
  WR: [TARGETS, ...RECEIVING],
  TE: [TARGETS, ...RECEIVING],
  K: [
    { label: 'FG', full: 'Field goals made and tried', value: (s) => `${n(s, 'fgm')}/${n(s, 'fga')}` },
    {
      label: 'FG %',
      full: 'Field goal percentage',
      value: (s) => (n(s, 'fga') ? `${Math.round((100 * n(s, 'fgm')) / n(s, 'fga'))}%` : '–'),
    },
    col('50+ yds', 'Field goals from 50 yards or more', 'fgm_50p'),
    { label: 'XP', full: 'Extra points made and tried', value: (s) => `${n(s, 'xpm')}/${n(s, 'xpa')}` },
  ],
  DEF: [
    col('Sacks', 'Sacks', 'sack'),
    col('INT', 'Interceptions', 'int'),
    col('Fum rec', 'Fumbles recovered', 'fum_rec', 'def_st_fum_rec'),
    col('TD', 'Touchdowns', 'def_td', 'def_st_td'),
    {
      label: 'PA/game',
      full: 'Points allowed per game',
      value: (s) => (n(s, 'gp') ? (n(s, 'pts_allow') / n(s, 'gp')).toFixed(1) : '–'),
    },
  ],
}

/** What the builder needs for one player: games played, and a value for each of the position's columns. */
export const seasonLine = (position: Position, stats: Stats) => {
  const games = n(stats, 'gp')
  return { games, line: games ? SEASON_COLUMNS[position].map((c) => c.value(stats)) : [] }
}
