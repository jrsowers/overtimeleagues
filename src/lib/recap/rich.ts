/** The only formatting a recap may use: **bold** and *italic*. Shared by the page and the email. */
export interface Span {
  text: string
  bold?: boolean
  italic?: boolean
}
export function spans(text: string): Span[] {
  const out: Span[] = []
  let at = 0
  for (const m of text.matchAll(/\*\*(\S(?:.*?\S)?)\*\*|\*(\S(?:.*?\S)?)\*/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) })
    out.push(m[1] ? { text: m[1], bold: true } : { text: m[2], italic: true })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}
export const plain = (text: string) =>
  spans(text)
    .map((s) => s.text)
    .join('')
/** A team may put an asterisk in its name. It must not start bolding the rest of the sentence. */
export const literal = (name: string) => name.replace(/\*/g, '∗')
