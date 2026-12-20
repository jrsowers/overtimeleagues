import { describe, expect, it } from 'vitest'
import { dealMascots, MASCOT_COLORS, mascotColor } from '@/lib/mascots'
import { sortRows, topThreeCut, type LeaderRow } from '@/lib/scoring/leaderboard'

const row = (id: string, total: number, remaining: number, round1 = 0): LeaderRow => ({
  id,
  team_name: id,
  manager_name: id,
  mascot: 0,
  rank: 1,
  tied: false,
  previousRank: null,
  rounds: [round1, 0, 0, 0],
  total,
  remaining,
  playing: 0,
})
const ids = (rows: LeaderRow[]) => rows.map((r) => r.id).join('')
const top = (s: number[]) => s.filter((x) => x >= topThreeCut(s))

describe('top three scores of a round', () => {
  it('keeps everyone level with third place', () => {
    expect(top([50, 40, 30, 20])).toEqual([50, 40, 30])
    expect(top([50, 40, 30, 30, 30, 20])).toEqual([50, 40, 30, 30, 30])
    expect(top([50, 50, 50, 40])).toEqual([50, 50, 50])
    expect(top([50, 50, 40, 30])).toEqual([50, 50, 40])
  })
  it('highlights nobody who has not scored', () => {
    expect(top([0, 0, 0])).toEqual([])
    expect(top([12, 0, 0, -2])).toEqual([12])
    expect(top([])).toEqual([])
  })
})
describe('sorting the leaderboard', () => {
  // Standings order. B and C are level on points, and B won the tiebreaker.
  const rows = [row('a', 90, 3, 10), row('b', 80, 9, 40), row('c', 80, 9, 20), row('d', 70, 5, 30)]
  it('goes both ways on any column', () => {
    expect(ids(sortRows(rows, { key: 1, high: true }))).toBe('bdca')
    expect(ids(sortRows(rows, { key: 1, high: false }))).toBe('acdb')
    expect(ids(sortRows(rows, { key: 'left', high: true }))).toBe('bcda')
    expect(ids(sortRows(rows, { key: 'left', high: false }))).toBe('adbc')
  })
  it('matches the standings, tiebreakers included, when sorted by total', () => {
    expect(ids(sortRows(rows, { key: 'total', high: true }))).toBe('abcd')
    expect(ids(sortRows(rows, { key: 'total', high: false }))).toBe('dcba')
  })
})
describe('mascots', () => {
  const entries = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `e${i}`, created_at: new Date(2026, 0, 1, 0, i).toISOString() }))
  it('gives 25 teams 25 colors, then starts over', () => {
    expect(new Set(MASCOT_COLORS).size).toBe(25)
    const worn = [...dealMascots(entries(26)).values()].map(mascotColor)
    expect(new Set(worn.slice(0, 25)).size).toBe(25)
    expect(worn[25]).toBe(worn[0])
  })
  it('does not change when the teams arrive in another order', () => {
    expect(dealMascots(entries(12).reverse()).get('e3')).toBe(3)
  })
})
