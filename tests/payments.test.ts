import { describe, expect, it } from 'vitest'
import { fromEasternInput, toEasternInput } from '@/lib/format'
import { isEligible, paymentsClosed } from '@/lib/payments/eligibility'
import { methodOf, parseMethods, readMethods } from '@/lib/payments/methods'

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
    for (const leaguesafe of [
      'https://evil.example/join/1',
      'javascript:alert(1)',
      '//evil.example',
      '@evil.example/x',
    ])
      expect(parse({ leaguesafe })).toHaveProperty('error')
    for (const m of readMethods([
      { type: 'leaguesafe', value: 'join/123' },
      { type: 'venmo', value: 'sam-smith' },
      { type: 'venmo', value: '../evil' },
      { type: 'stripe', value: 'abc123' },
    ]))
      expect(new URL(methodOf(m.type)!.link!(m.value, 2000, 'A & B')).hostname).toMatch(
        /^(www\.leaguesafe|venmo)\.com$/,
      )
    expect(
      readMethods([
        { type: 'venmo', value: '../evil' },
        { type: 'stripe', value: 'abc123' },
      ]),
    ).toEqual([])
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
