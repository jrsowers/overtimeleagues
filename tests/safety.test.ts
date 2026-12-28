import { withLinks } from '@/lib/league-request'
import { describe, expect, it } from 'vitest'
import { cleanLine, readable } from '@/lib/clean-text'
import { parseMethods } from '@/lib/payments/methods'
import { safeNext } from '@/lib/safe-next'

describe('where a sign-in link may lead', () => {
  it('keeps paths on this site', () => {
    expect(safeNext('/l/test/roster?x=1')).toBe('/l/test/roster?x=1')
    expect(safeNext('/join/abc')).toBe('/join/abc')
  })
  it('lands on the dashboard when no page asked', () => {
    for (const none of ['/', '', undefined]) expect(safeNext(none)).toBe('/dashboard')
  })
  it('never leaves it', () => {
    for (const bad of [
      '//evil.example',
      '/.//evil.example',
      '/..//evil.example',
      '/x/..//evil.example',
      '/%2e//evil.example',
      '/\t/evil.example',
      '/\\evil.example',
      'https://evil.example',
      'javascript:alert(1)',
      null,
    ]) {
      const to = safeNext(bad)
      expect(new URL(to, 'https://ours.example').origin, String(bad)).toBe('https://ours.example')
      expect(to.startsWith('//'), String(bad)).toBe(false)
    }
  })
})
describe('payment details', () => {
  it('turns down a huge value at once', () => {
    const t = performance.now()
    expect(parseMethods((m) => (m === 'zelle' ? `a@${'.'.repeat(900_000)}@` : ''))).toHaveProperty('error')
    expect(parseMethods((m) => (m === 'venmo' ? '/'.repeat(900_000) : ''))).toHaveProperty('error')
    expect(performance.now() - t).toBeLessThan(200)
  })
})
describe('names', () => {
  it('drops characters nobody can see, so names cannot be blank or copied', () => {
    expect(cleanLine('  Pat\u200B At\u202Etack \n')).toBe('Pat Attack')
    expect(readable(cleanLine('\u200B\u3164\u2800'))).toBe(false)
  })
  it('drops a joiner that joins nothing', () => {
    expect(cleanLine('Pat\u200D Attack\u200D')).toBe('Pat Attack')
  })
  it('leaves real names alone', () => {
    for (const n of ['Zoë Núñez', 'O’Brien-Smith', '李小龙 Lee', '🏴‍☠️ Raiders', '👨‍👩‍👧 Family'])
      expect(cleanLine(n)).toBe(n.normalize('NFC'))
  })
})

describe('links in what a stranger typed', () => {
  const links = (t: string) =>
    withLinks(t)
      .filter((w) => w.href)
      .map((w) => w.href)
  it('links web addresses and nothing else', () => {
    expect(links('I am instagram.com/al, or see https://al.example/me.')).toEqual([
      'https://instagram.com/al',
      'https://al.example/me',
    ])
    expect(links('javascript:alert(1) data:text/html,x al@example.com https://bank.com@evil.example/ etc.So')).toEqual(
      [],
    )
  })
  it('keeps every character', () => {
    const t = 'Hi, (see al.com/x).\n\nThanks!  Al'
    expect(
      withLinks(t)
        .map((w) => w.text)
        .join(''),
    ).toBe(t)
  })
})
