import { describe, expect, it } from 'vitest'
import board from './fixtures/scoreboard-2025.json'
import { FANTASYDATA_2025, scorePlayer, type Stats } from '@/lib/scoring/rules'
import type { Position } from '@/lib/season/config'

describe('against the real 2025 scoreboard', () => {
  it('reproduces every hand-entered player score', () => {
    expect(board.length).toBe(174)
    const off = board.filter(
      (r) => Math.abs(scorePlayer(r.position as Position, r.stats as Stats, FANTASYDATA_2025) - r.expected) > 0.051,
    )
    expect(off).toEqual([])
  })
})
describe('overtime scoring', () => {
  it('charges turnovers to the offense and pays the defense', () => {
    expect(scorePlayer('QB', { pass_yd: 250, pass_td: 2, pass_int: 1, fum_lost: 1 })).toBe(14)
    expect(scorePlayer('DEF', { pts_allow: 17, sack: 3, int: 1, ff: 2, fum_rec: 1, blk_kick: 1 })).toBe(12)
  })
  it('pays more for longer kicks and charges for short misses', () => {
    expect(scorePlayer('K', { fgm: 3, fgm_30_39: 1, fgm_40_49: 1, fgm_50p: 1, xpm: 2 })).toBe(14)
    expect(scorePlayer('K', { fgm_50p: 2, fgm_60p: 1 })).toBe(11)
    expect(scorePlayer('K', { xpmiss: 1, fgmiss_30_39: 1, fgmiss_50p: 1 })).toBe(-2)
  })
  it('scores a defense nothing until it has played', () => {
    expect(scorePlayer('DEF', {})).toBe(0)
    expect(scorePlayer('DEF', { pts_allow: 0 })).toBe(10)
  })
})
