import { describe, expect, it } from 'vitest'
import { describeInjury } from '@/lib/season/injury'

describe('injury labels', () => {
  it('tells IR, Out and Questionable apart', () => {
    const all = ['IR', 'Out', 'Questionable'].map((s) => describeInjury(s)!)
    expect(all.map((i) => i.label)).toEqual(['IR', 'Out', 'Questionable'])
    expect(new Set(all.map((i) => i.tone)).size).toBe(3)
  })
  it('says nothing about a healthy player and never hides a status it does not know', () => {
    for (const s of [null, undefined, '', ' ']) expect(describeInjury(s)).toBeNull()
    expect(describeInjury('DNR')!.label).toBe('DNR')
  })
})
