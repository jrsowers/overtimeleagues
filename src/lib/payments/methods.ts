/**
 * Ways to pay a commissioner. The app never holds or moves money: it builds a
 * link to the commissioner's own account and the payment happens over there.
 * Only a name or number is stored, so a typed-in link can never send a player
 * somewhere unexpected.
 *
 * There is no Stripe on purpose. Its rules ban fantasy leagues with cash prizes.
 * Venmo and PayPal restrict them too without prior approval, so the owner is
 * told that where they add one. Sources: docs/PAYMENTS.md.
 */
import { z } from 'zod'

export interface MethodType {
  type: string
  name: string
  /** For the commissioner's form. */ label: string
  placeholder: string
  hint?: string
  clean: (raw: string) => string
  valid: RegExp
  error: string
  /** Null when the service has no link, only a name to look up. */
  link: ((value: string, cents: number, note: string) => string) | null
  show: (value: string) => string
}
const dollars = (cents: number) => (cents / 100).toFixed(2)
const handle = (host: string) => (raw: string) =>
  raw
    .trim()
    .replace(new RegExp(`^(https?://)?(www\\.)?${host}/(u/)?`, 'i'), '')
    .replace(/[/?].*$/, '')
    .replace(/^[@$]/, '')

export const METHODS: MethodType[] = [
  {
    type: 'leaguesafe',
    name: 'LeagueSafe',
    label: 'LeagueSafe invite link',
    placeholder: 'https://www.leaguesafe.com/…',
    hint: 'Made for league dues. It holds the money and takes cards and e-checks.',
    clean: (raw) =>
      raw
        .trim()
        .replace(/^(https?:\/\/)?(www\.)?leaguesafe\.com\//i, '')
        .replace(/#.*$/, ''),
    valid: /^[A-Za-z0-9][A-Za-z0-9/_?=&-]{2,150}$/,
    error: 'Paste the invite link LeagueSafe gave you. It starts with https://www.leaguesafe.com/.',
    link: (v) => `https://www.leaguesafe.com/${v}`,
    show: () => 'Card or e-check',
  },
  {
    type: 'venmo',
    name: 'Venmo',
    label: 'Venmo username',
    placeholder: '@your-name',
    clean: handle('(account\\.)?venmo\\.com'),
    valid: /^[A-Za-z0-9_-]{5,30}$/,
    error: 'That doesn’t look like a Venmo username.',
    link: (v, c, note) => `https://venmo.com/${v}?txn=pay&amount=${dollars(c)}&note=${encodeURIComponent(note)}`,
    show: (v) => `@${v}`,
  },
  {
    type: 'paypal',
    name: 'PayPal',
    label: 'PayPal.Me name',
    placeholder: 'paypal.me/yourname',
    clean: handle('paypal\\.(me|com/paypalme)'),
    valid: /^[A-Za-z0-9]{1,20}$/,
    error: 'That doesn’t look like a PayPal.Me name.',
    link: (v, c) => `https://paypal.me/${v}/${dollars(c)}USD`,
    show: (v) => `paypal.me/${v}`,
  },
  {
    type: 'cashapp',
    name: 'Cash App',
    label: 'Cash App $cashtag',
    placeholder: '$yourname',
    clean: handle('cash\\.app'),
    valid: /^[A-Za-z][A-Za-z0-9_-]{0,19}$/,
    error: 'That doesn’t look like a $cashtag.',
    link: (v, c) => `https://cash.app/$${v}/${dollars(c)}`,
    show: (v) => `$${v}`,
  },
  {
    type: 'zelle',
    name: 'Zelle',
    label: 'Zelle email or phone number',
    placeholder: 'you@example.com',
    hint: 'Zelle has no payment links, so players copy this into their bank’s app.',
    clean: (raw) => raw.trim(),
    valid: /^([^\s@]+@[^\s@]+\.[^\s@]+|\+?1?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})$/,
    error: 'Enter the email or U.S. phone number your Zelle uses.',
    link: null,
    show: (v) => v,
  },
]
export const methodOf = (type: string) => METHODS.find((m) => m.type === type)

const Saved = z.array(z.object({ type: z.string(), value: z.string() }))
export type PaymentMethod = z.infer<typeof Saved>[number]
/** Anything that no longer passes is dropped rather than shown. */
export const readMethods = (raw: unknown): PaymentMethod[] => {
  const p = Saved.safeParse(raw)
  return p.success ? p.data.filter((m) => methodOf(m.type)?.valid.test(m.value)) : []
}
/** Reads the commissioner's form: one optional field per method. */
export function parseMethods(get: (type: string) => unknown): { methods: PaymentMethod[] } | { error: string } {
  const methods: PaymentMethod[] = []
  for (const m of METHODS) {
    const raw = String(get(m.type) ?? '').trim()
    if (!raw) continue
    const value = m.clean(raw)
    if (!m.valid.test(value)) return { error: m.error }
    methods.push({ type: m.type, value })
  }
  return { methods }
}
/** What goes back into the owner's form: the link where a link was pasted, the name otherwise. */
export const formValue = (m: PaymentMethod) => {
  const t = methodOf(m.type)!
  return m.type === 'leaguesafe' ? t.link!(m.value, 0, '') : t.show(m.value)
}
/** How a payment can be recorded. Cash and checks never touch a link. */
export const RECORDED_AS = [...METHODS.map((m) => m.name), 'Cash', 'Check', 'Other']
