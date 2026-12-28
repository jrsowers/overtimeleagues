import { describe, expect, it } from 'vitest'
import { payouts, PRIZE_SPLITS, prizesFor, rankEntries, readSplit, type EntryScore } from '@/lib/scoring/standings'
const e = (id: string, rounds: number[], superBowlActive = 0): EntryScore => ({
  id,
  rounds: rounds as EntryScore['rounds'],
  superBowlActive,
})

describe('tiebreakers', () => {
  it('breaks a tied total on Super Bowl score, then active players', () => {
    const r = rankEntries([e('a', [50, 50, 0, 10], 3), e('b', [50, 40, 0, 20], 1), e('c', [60, 40, 0, 10], 4)])
    expect(r.map((x) => x.id)).toEqual(['b', 'c', 'a'])
    expect(r[0].decidedBy).toBe('super-bowl-score')
    expect(r[2].decidedBy).toBe('super-bowl-players')
  })
  it('shares a rank when nothing separates them, and skips the next', () => {
    const r = rankEntries([e('a', [10, 0, 0, 5], 1), e('b', [10, 0, 0, 5], 1), e('c', [1, 0, 0, 0])])
    expect(r.map((x) => x.rank)).toEqual([1, 1, 3])
    expect(r[0].tied).toBe(true)
    expect(r[2].tied).toBe(false)
  })
  it('is not fooled by floating point', () => {
    expect(rankEntries([e('a', [0.1, 0.2, 0, 0]), e('b', [0.3, 0, 0, 0])]).map((x) => x.rank)).toEqual([1, 1])
  })
})
describe('payouts', () => {
  const s = (...ranks: number[]) => ranks.map((rank, i) => ({ id: String(i), rank }))
  it('pays the winner everything up to $200 and splits 60/30/10 above it', () => {
    expect([...payouts(s(1, 2, 3), 20_000)]).toEqual([['0', 20_000]])
    expect([...payouts(s(1, 2, 3, 4), 30_000).values()]).toEqual([18_000, 9_000, 3_000])
  })
  it('uses the split the owner chose, whatever the pot', () => {
    expect([...payouts(s(1, 2, 3), 10_000, [70, 30]).values()]).toEqual([7_000, 3_000])
    expect([...payouts(s(1, 2, 3), 30_000, [100]).values()]).toEqual([30_000])
    for (const { value } of PRIZE_SPLITS) expect(readSplit(value).reduce((t, n) => t + n, 0)).toBe(100)
  })
  it('shows what each choice pays, down to the last cent', () => {
    expect(PRIZE_SPLITS.map((s) => prizesFor(10_000, readSplit(s.value)))).toEqual([
      [10_000],
      [6_000, 3_000, 1_000],
      [4_500, 2_500, 1_500, 1_000, 500],
    ])
    for (const { value } of PRIZE_SPLITS)
      expect(prizesFor(12_345, readSplit(value)).reduce((a, b) => a + b)).toBe(12_345)
  })
  it('pools prizes across tied places and never loses a cent', () => {
    expect([...payouts(s(1, 1, 3), 30_000).values()]).toEqual([13_500, 13_500, 3_000])
    expect([...payouts(s(1, 1, 1), 10_000).values()].reduce((a, b) => a + b)).toBe(10_000)
    expect([...payouts(s(1, 2), 30_001).values()].reduce((a, b) => a + b)).toBe(30_001)
  })
})
