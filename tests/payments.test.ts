import { describe, expect, it } from 'vitest'
import { dollarsInput, fromEasternInput, readDollars, toEasternInput } from '@/lib/format'
import { isEligible, paymentsClosed } from '@/lib/payments/eligibility'
import { methodNames, methodOf, METHODS, paidWith, parseMethods, readMethods } from '@/lib/payments/methods'

const kick = '2027-01-16T21:30:00Z',
  season = { first_kickoff: kick, teams_set_at: '2027-01-10T04:00:00Z' },
  before = Date.parse(kick) - 1,
  after = Date.parse(kick)

describe('paid by kickoff', () => {
  const fee = { entry_fee_cents: 2000 }
  it('counts everyone until kickoff, then only teams with a recorded payment', () => {
    expect(isEligible(fee, season, { paid: false }, before)).toBe(true)
    expect(isEligible(fee, season, { paid: false }, after)).toBe(false)
    expect(isEligible(fee, season, { paid: true }, after)).toBe(true)
  })
  it('never applies to a free league, or before the schedule is real', () => {
    expect(isEligible({ entry_fee_cents: 0 }, season, { paid: false }, after)).toBe(true)
    expect(paymentsClosed({ ...season, teams_set_at: null }, after)).toBe(false)
  })
})
describe('an entry fee as people type it', () => {
  it('reads dollars and cents, and refuses anything else', () => {
    expect(['$10.00', '10', ' $1,000 ', '7.5', '.50', '', '0'].map(readDollars)).toEqual([
      1000, 1000, 100_000, 750, 50, 0, 0,
    ])
    for (const bad of ['ten', '-5', '1.234', '1e3', '10 dollars', '$'.repeat(3) + 'x', 'NaN'])
      expect(readDollars(bad), bad).toBeNull()
    expect(dollarsInput(1000)).toBe('$10.00')
  })
})
describe('payment methods', () => {
  const parse = (o: Record<string, string>) => parseMethods((t) => o[t])
  it('accepts a name, a handle or a pasted link', () => {
    for (const venmo of ['sam-smith', '@sam-smith', 'https://venmo.com/sam-smith', 'venmo.com/u/sam-smith?x=1'])
      expect(parse({ venmo })).toEqual({ methods: [{ type: 'venmo', value: 'sam-smith' }] })
    expect(parse({ paypal: 'https://www.paypal.com/paypalme/samsmith' })).toEqual({
      methods: [{ type: 'paypal', value: 'samsmith' }],
    })
    expect(parse({ cashapp: '$samsmith' })).toEqual({ methods: [{ type: 'cashapp', value: 'samsmith' }] })
  })
  it('never lets a link point anywhere but the service it names', () => {
    for (const cashapp of ['https://evil.example/join/1', 'javascript:alert(1)', '//evil.example', '@evil.example/x'])
      expect(parse({ cashapp })).toHaveProperty('error')
    for (const m of readMethods([
      { type: 'cashapp', value: 'samsmith' },
      { type: 'venmo', value: 'sam-smith' },
      { type: 'venmo', value: '../evil' },
      { type: 'stripe', value: 'abc123' },
    ]))
      expect(new URL(methodOf(m.type)!.link!(m.value, 2000, 'A & B')).hostname).toMatch(/^(cash\.app|venmo\.com)$/)
    expect(
      readMethods([
        { type: 'venmo', value: '../evil' },
        { type: 'stripe', value: 'abc123' },
        { type: 'leaguesafe', value: 'join/123' },
      ]),
    ).toEqual([])
  })
  it('offers cash sharing apps only, and lists them in plain words', () => {
    expect(METHODS.map((m) => m.name)).toEqual(['PayPal', 'Venmo', 'Zelle', 'Cash App'])
    const all = readMethods([
      { type: 'paypal', value: 'sam' },
      { type: 'venmo', value: 'sam-smith' },
      { type: 'zelle', value: 'sam@example.com' },
    ])
    expect(methodNames(all)).toBe('PayPal, Venmo or Zelle')
    expect(methodNames(all.slice(0, 1))).toBe('PayPal')
    expect(paidWith(all)).toEqual(['PayPal', 'Venmo', 'Zelle', 'Cash', 'Check', 'Other'])
  })
  it('fills in the amount and a note', () => {
    const u = new URL(methodOf('venmo')!.link!('sam-smith', 2550, 'Wide Right & Co, The League'))
    expect(u.searchParams.get('amount')).toBe('25.50')
    expect(u.searchParams.get('note')).toBe('Wide Right & Co, The League')
  })
})
describe('Eastern time in a form', () => {
  it('survives the round trip in winter and in summer', () => {
    expect(fromEasternInput('2027-01-16T16:30')).toBe('2027-01-16T21:30:00.000Z')
    expect(fromEasternInput('2027-07-04T12:00')).toBe('2027-07-04T16:00:00.000Z')
    expect(toEasternInput(kick)).toBe('2027-01-16T16:30')
    expect(fromEasternInput('soon')).toBeNull()
  })
})
