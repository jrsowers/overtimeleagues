/** Choices on the request form, and how the answers read back. Pages hand these to the form, so it stays small. */
import { METHODS } from '@/lib/payments/methods'

export const HEARD = [
  'A friend or family member',
  'I’ve played in an Overtime League',
  'Social media',
  'Google or another search engine',
  'Reddit or an online forum',
  'A podcast, newsletter or article',
]
export interface Choice {
  value: string
  label: string
}
export const PAY_BY: Choice[] = [
  ...METHODS.map((m) => ({ value: m.type, label: m.name })),
  { value: 'cash', label: 'Cash / In Person' },
  { value: 'other', label: 'Other' },
]
export const MONEY = { free: 'Free', paid: 'Paid', unsure: 'Unsure' } as const
export type Money = keyof typeof MONEY
/** "Venmo, Cash / In Person, Trade you for a beer" */
export const payLabels = (types: string[], other: string | null) =>
  PAY_BY.filter((p) => types.includes(p.value))
    .map((p) => (p.value === 'other' ? (other ?? p.label) : p.label))
    .join(', ')

const SITE = /^[\w-]+(\.[\w-]+)*\.(com|net|org|io|co|me|app|dev|tv|gg|us|edu|link)(\/\S*)?$/i
/** Splits what a stranger typed into plain words and web addresses. Only http and https ever become links. */
export function withLinks(text: string): { text: string; href?: string }[] {
  return text.split(/(\s+)/).flatMap((word) => {
    const [, bare, rest] = word.match(/^([\s\S]*?)([.,;:!?)]*)$/)!,
      url = /^https?:\/\//i.test(bare) ? URL.parse(bare) : SITE.test(bare) ? URL.parse(`https://${bare}`) : null
    if (!url || url.username || url.password) return word ? [{ text: word }] : []
    return [{ text: bare, href: url.href }, ...(rest ? [{ text: rest }] : [])]
  })
}
