import { describe, expect, it } from 'vitest'
import { choreograph, type ScrambleRow } from '@/lib/shuffle/choreograph'

const rows = (to: number[], mine = -1): ScrambleRow[] =>
  to.map((t, i) => ({ id: `t${i}`, name: `Team ${i}`, mascot: i, from: i + 1, to: t, mine: i === mine }))
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const shuffled = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i + 1)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

describe('the standings scramble', () => {
  it('always starts and ends on the real standings, and never loses anyone on the way', () => {
    for (let n = 2; n <= 40; n++) {
      const all = rows(shuffled(n), n - 1),
        s = choreograph(all)!,
        ids = s.cast.map((a) => a.id)
      const sorted = (k: 'from' | 'to') => [...s.cast].sort((a, b) => a[k] - b[k]).map((a) => a.id)
      expect(s.beats[0].order).toEqual(sorted('from'))
      expect(s.beats.at(-1)!.order).toEqual(sorted('to'))
      expect(ids.length).toBe(Math.min(n, 10))
      for (const b of s.beats) expect([...b.order].sort()).toEqual([...ids].sort())
    }
  })
  it('always includes the viewer, the top three and last place', () => {
    for (let k = 0; k < 30; k++) {
      const s = choreograph(rows(shuffled(30), k))!
      expect(s.cast.some((a) => a.mine)).toBe(true)
      for (const place of [1, 2, 3, 30]) expect(s.cast.some((a) => a.to === place)).toBe(true)
    }
  })
  it('boots the one who fell furthest, and lets the unmoved hide', () => {
    const s = choreograph(rows([6, 1, 2, 3, 5, 4, 7]))!
    expect(s.cast.find((a) => a.role === 'faller')!.id).toBe('t0')
    expect(s.cast.find((a) => a.id === 't6')!.role).toBe('coward')
    const boot = s.beats.find((b) => Object.values(b.moves).includes('kicked'))!
    expect(boot.moves.t0).toBe('kicked')
    expect(Object.values(boot.moves).filter((m) => m === 'kick').length).toBe(1)
  })
  it('copes when nobody moved, and stays away when there is nobody to fight', () => {
    expect(choreograph(rows([1, 2, 3]))!.beats.at(-1)!.order).toEqual(['t0', 't1', 't2'])
    expect(choreograph(rows([1]))).toBeNull()
  })
})
