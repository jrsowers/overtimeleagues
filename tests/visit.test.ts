import { describe, expect, it } from 'vitest'
import { adFrom, nextVisit } from '@/lib/visit'

describe('counting visits', () => {
  it('reads the ad from its link, and nothing that isn’t a plain name', () => {
    expect(adFrom('?utm_source=reddit&utm_content=F1-spreadsheet')).toBe('f1-spreadsheet')
    expect(adFrom('?utm_source=reddit')).toBe('reddit')
    expect(adFrom('')).toBe('')
    for (const bad of ['pat@example.test', '<b>', 'a.b', 'x'.repeat(41)])
      expect(adFrom(`?utm_content=${encodeURIComponent(bad)}`)).toBe('')
  })
  it('counts each step once, and remembers the ad on later pages', () => {
    const a = nextVisit(undefined, 'builder', 'f1')
    expect(a).toEqual({ ad: 'f1', count: ['visit', 'builder'], value: 'f1.01' })
    expect(nextVisit(a.value, 'builder').count).toEqual([])
    const b = nextVisit(a.value, 'form')
    expect(b).toEqual({ ad: 'f1', count: ['form'], value: 'f1.013' })
    expect(nextVisit(b.value, 'asked')).toEqual({ ad: 'f1', count: ['asked'], value: 'f1.0134' })
  })
  it('starts over for a different ad, and ignores a cookie someone made up', () => {
    expect(nextVisit('f1.013', 'visit', 'b1')).toEqual({ ad: 'b1', count: ['visit'], value: 'b1.0' })
    expect(nextVisit('nonsense', 'visit')).toEqual({ ad: '', count: ['visit'], value: '.0' })
    expect(nextVisit('f1.0;x', 'visit').ad).toBe('')
  })
})
