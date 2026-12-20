/** Sleeper: players, injuries and player stats. Free for non-commercial use; the stats feed is undocumented, so parse defensively. */
import { z } from 'zod'
import { getJson } from './http'
import { POSITIONS, type Position } from '@/lib/season/config'
import { STAT_KEYS, type Stats } from '@/lib/scoring/rules'
import { SEASON_KEYS } from '@/lib/scoring/season'

const isPosition = (p: unknown): p is Position => POSITIONS.includes(p as Position)
const RawPlayer = z.object({
  player_id: z.string(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  position: z.string().nullish(),
  fantasy_positions: z.array(z.string()).nullish(),
  team: z.string().nullish(),
  active: z.boolean().nullish(),
  injury_status: z.string().nullish(),
  depth_chart_order: z.number().nullish(),
})
export interface SleeperPlayer {
  player_id: string
  full_name: string
  position: Position
  team: string
  injury_status: string | null
  depth: number | null
}

/** Fullbacks and other oddities take their first fantasy position. */
const toPosition = (p: { position?: string | null; fantasy_positions?: string[] | null }) =>
  isPosition(p.position) ? p.position : (p.fantasy_positions?.find(isPosition) ?? null)

export function parsePlayers(json: unknown): SleeperPlayer[] {
  const out: SleeperPlayer[] = []
  for (const raw of Object.values(z.record(z.string(), z.unknown()).parse(json))) {
    const r = RawPlayer.safeParse(raw)
    if (!r.success) continue
    const p = r.data,
      position = toPosition(p)
    if (!position || !p.team || !p.active) continue
    out.push({
      player_id: p.player_id,
      full_name: `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim(),
      position,
      team: p.team,
      injury_status: p.injury_status ?? null,
      depth: p.depth_chart_order ?? null,
    })
  }
  return out
}
export const fetchPlayers = async () => parsePlayers(await getJson('https://api.sleeper.app/v1/players/nfl', 45_000))

const RawStat = z.object({
  player_id: z.string(),
  team: z.string().nullish(),
  stats: z.record(z.string(), z.unknown()).nullish(),
  player: z
    .object({
      first_name: z.string().nullish(),
      last_name: z.string().nullish(),
      position: z.string().nullish(),
      fantasy_positions: z.array(z.string()).nullish(),
    })
    .nullish(),
})
export interface StatLine {
  player_id: string
  full_name: string
  team: string | null
  position: Position | null
  stats: Stats
  appeared: boolean
}

export function parseStats(json: unknown, keys: readonly string[] = STAT_KEYS): StatLine[] {
  const out: StatLine[] = []
  for (const raw of z.array(z.unknown()).parse(json)) {
    const r = RawStat.safeParse(raw)
    if (!r.success || !r.data.stats) continue
    const s = r.data.stats,
      stats: Stats = {}
    for (const k of keys) if (typeof s[k] === 'number' && Number.isFinite(s[k])) stats[k] = s[k]
    // In a shutout Sleeper leaves points allowed out and sets only this flag. A season total always has the points.
    if (stats.pts_allow === undefined && Number(s.pts_allow_0 ?? 0) > 0) stats.pts_allow = 0
    out.push({
      player_id: r.data.player_id,
      full_name: `${r.data.player?.first_name ?? ''} ${r.data.player?.last_name ?? ''}`.trim(),
      team: r.data.team ?? null,
      position: r.data.player ? toPosition(r.data.player) : null,
      stats,
      appeared: Number(s.gms_active ?? s.gp ?? 0) > 0 && Number(s.gp ?? 0) > 0,
    })
  }
  return out
}
export const fetchRoundStats = async (year: number, round: number) =>
  parseStats(await getJson(`https://api.sleeper.com/stats/nfl/${year}/${round}?season_type=post`))
export const fetchSeasonStats = async (year: number) =>
  parseStats(await getJson(`https://api.sleeper.com/stats/nfl/${year}?season_type=regular`, 45_000), SEASON_KEYS)
