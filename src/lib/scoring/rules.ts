/**
 * Scoring. The rules page renders from these same objects, so what players are
 * told and what they are scored on cannot drift apart.
 */
import type { Position } from '@/lib/season/config'

export type Stats = Record<string, number | undefined>
export interface Rule {
  label: string
  points: number
  /** Sleeper stat keys that add up to the quantity. */ keys: string[]
  /** Keys to subtract. */ minus?: string[]
  per?: string
}
export interface RuleSet {
  id: string
  offense: Rule[]
  kicking: Rule[]
  defense: Rule[]
  pointsAllowed: {
    max: number
    label: string
    points: number
    /** Sleeper's count of games in this band. */ games: string
  }[]
}

const POINTS_ALLOWED = [
  { max: 0, label: 'Shutout', points: 10, games: 'pts_allow_0' },
  { max: 6, label: '1–6 points allowed', points: 7, games: 'pts_allow_1_6' },
  { max: 13, label: '7–13 points allowed', points: 4, games: 'pts_allow_7_13' },
  { max: 20, label: '14–20 points allowed', points: 1, games: 'pts_allow_14_20' },
  { max: 27, label: '21–27 points allowed', points: 0, games: 'pts_allow_21_27' },
  { max: 34, label: '28–34 points allowed', points: -1, games: 'pts_allow_28_34' },
  { max: Infinity, label: '35+ points allowed', points: -4, games: 'pts_allow_35p' },
]
const OFFENSE: Rule[] = [
  { label: 'Passing yards', points: 0.04, keys: ['pass_yd'], per: '1 per 25 yards' },
  { label: 'Passing touchdown', points: 4, keys: ['pass_td'] },
  { label: 'Interception thrown', points: -2, keys: ['pass_int'] },
  { label: 'Rushing yards', points: 0.1, keys: ['rush_yd'], per: '1 per 10 yards' },
  { label: 'Rushing touchdown', points: 6, keys: ['rush_td'] },
  { label: 'Reception', points: 0.5, keys: ['rec'] },
  { label: 'Receiving yards', points: 0.1, keys: ['rec_yd'], per: '1 per 10 yards' },
  { label: 'Receiving touchdown', points: 6, keys: ['rec_td'] },
  { label: 'Return or recovery touchdown', points: 6, keys: ['st_td', 'fum_rec_td'] },
  { label: 'Two-point conversion', points: 2, keys: ['pass_2pt', 'rush_2pt', 'rec_2pt'] },
  { label: 'Fumble lost', points: -2, keys: ['fum_lost'] },
]

/** House rules: turnovers hurt, defenses get paid for causing them, long kicks pay more. */
export const OVERTIME: RuleSet = {
  id: 'overtime-1',
  offense: OFFENSE,
  kicking: [
    { label: 'Field goal, under 40 yards', points: 3, keys: ['fgm_0_19', 'fgm_20_29', 'fgm_30_39'] },
    { label: 'Field goal, 40–49 yards', points: 4, keys: ['fgm_40_49'] },
    { label: 'Field goal, 50–59 yards', points: 5, keys: ['fgm_50p'], minus: ['fgm_60p'] },
    { label: 'Field goal, 60+ yards', points: 6, keys: ['fgm_60p'] },
    { label: 'Extra point made', points: 1, keys: ['xpm'] },
    { label: 'Extra point missed', points: -1, keys: ['xpmiss'] },
    { label: 'Field goal missed, under 40 yards', points: -1, keys: ['fgmiss_0_19', 'fgmiss_20_29', 'fgmiss_30_39'] },
  ],
  defense: [
    { label: 'Sack', points: 1, keys: ['sack'] },
    { label: 'Interception', points: 2, keys: ['int'] },
    { label: 'Forced fumble', points: 1, keys: ['ff', 'def_st_ff'] },
    { label: 'Fumble recovery', points: 2, keys: ['fum_rec', 'def_st_fum_rec'] },
    { label: 'Safety', points: 2, keys: ['safe'] },
    { label: 'Blocked kick', points: 2, keys: ['blk_kick'] },
    { label: 'Defensive or return touchdown', points: 6, keys: ['def_td', 'def_st_td'] },
    { label: 'Two-point return', points: 2, keys: ['def_2pt'] },
  ],
  pointsAllowed: POINTS_ALLOWED,
}

/** FantasyData's scoring, as used through 2025. Kept to prove the engine against that season's real scoreboard. */
export const FANTASYDATA_2025: RuleSet = {
  id: 'fantasydata-2025',
  offense: OFFENSE,
  pointsAllowed: POINTS_ALLOWED,
  kicking: [
    { label: 'Field goal, under 50 yards', points: 3, keys: ['fgm'], minus: ['fgm_50p'] },
    { label: 'Field goal, 50+ yards', points: 5, keys: ['fgm_50p'] },
    { label: 'Extra point made', points: 1, keys: ['xpm'] },
  ],
  defense: OVERTIME.defense.filter((r) => !['Forced fumble', 'Blocked kick', 'Two-point return'].includes(r.label)),
}

export interface ScoreLine {
  label: string
  qty: number
  points: number
}
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const n = (s: Stats, k: string) => Number(s[k] ?? 0) || 0

export function scoreLines(position: Position, stats: Stats, rules: RuleSet = OVERTIME): ScoreLine[] {
  const set =
    position === 'DEF' ? rules.defense : position === 'K' ? [...rules.kicking, ...rules.offense] : rules.offense
  const lines = set
    .map((r) => {
      const qty = r.keys.reduce((t, k) => t + n(stats, k), 0) - (r.minus ?? []).reduce((t, k) => t + n(stats, k), 0)
      return { label: r.label, qty, points: round2(qty * r.points) }
    })
    .filter((l) => l.qty !== 0)
  if (position === 'DEF' && stats.pts_allow !== undefined) {
    const band = rules.pointsAllowed.find((b) => n(stats, 'pts_allow') <= b.max)!
    lines.push({ label: band.label, qty: n(stats, 'pts_allow'), points: band.points })
  }
  return lines
}

export const scorePlayer = (position: Position, stats: Stats, rules: RuleSet = OVERTIME) =>
  round2(scoreLines(position, stats, rules).reduce((t, l) => t + l.points, 0))

/** Every stat key the engine reads; the sync stores only these. */
export const STAT_KEYS = [
  ...new Set(
    [OVERTIME, FANTASYDATA_2025]
      .flatMap((r) => [...r.offense, ...r.kicking, ...r.defense].flatMap((x) => [...x.keys, ...(x.minus ?? [])]))
      .concat('pts_allow'),
  ),
]
