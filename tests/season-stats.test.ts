import { describe, expect, it } from 'vitest'
import season from './fixtures/season-2025.json'
import { parseStats } from '@/lib/providers/sleeper'
import { scorePlayer, type Stats } from '@/lib/scoring/rules'
import { scoreSeason, SEASON_COLUMNS, SEASON_KEYS, seasonLine } from '@/lib/scoring/season'
import type { Position } from '@/lib/season/config'

const defense = (stats: Stats) => ({ player_id: 'SEA', team: 'SEA', stats, player: { position: 'DEF' } })

describe('shutouts', () => {
  it('pays a defense for a shutout even though the feed leaves points allowed out', () => {
    // Seattle against Minnesota, week 13 of 2025, as Sleeper sends it.
    const [s] = parseStats([defense({ sack: 4, pts_allow_0: 1, gp: 1 })])
    expect(s.stats.pts_allow).toBe(0)
    expect(scorePlayer('DEF', s.stats)).toBe(14)
  })
  it('does not invent a shutout before a defense has played', () => {
    const [s] = parseStats([defense({ sack: 0 })])
    expect(scorePlayer('DEF', s.stats)).toBe(0)
  })
})

describe('season totals', () => {
  it('pays a defense game by game, so its season equals the sum of its weeks', () => {
    const weeks: Stats[] = [
        { pts_allow_0: 1, sack: 2 },
        { pts_allow: 17, pts_allow_14_20: 1, int: 1 },
        { pts_allow: 38, pts_allow_35p: 1 },
      ],
      total = weeks.reduce<Stats>((t, w) => {
        for (const [k, v] of Object.entries(w)) t[k] = (t[k] ?? 0) + v!
        return t
      }, {})
    const byWeek = parseStats(weeks.map(defense)).reduce((t, w) => t + scorePlayer('DEF', w.stats), 0)
    expect(scoreSeason('DEF', parseStats([defense(total)], SEASON_KEYS)[0].stats)).toBe(byWeek)
  })
  it('has a value for every column of every player who played', () => {
    for (const p of season.players) {
      const { games, line } = seasonLine(p.position as Position, p.season_stats as Stats)
      expect(line).toHaveLength(games ? SEASON_COLUMNS[p.position as Position].length : 0)
      expect(line.join()).not.toMatch(/NaN|undefined/)
    }
  })
  it('shows a quarterback what was asked for', () => {
    expect(SEASON_COLUMNS.QB.map((c) => c.full)).toEqual([
      'Passing yards',
      'Passing touchdowns',
      'Interceptions thrown',
      'Rushing yards',
      'Rushing touchdowns',
    ])
    expect(seasonLine('QB', { gp: 10, pass_yd: 1905, pass_td: 10, pass_int: 10, rush_yd: 111, rush_td: 1 })).toEqual({
      games: 10,
      line: ['1,905', '10', '10', '111', '1'],
    })
  })
})
