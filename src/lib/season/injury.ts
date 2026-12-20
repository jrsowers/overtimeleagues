/** Sleeper's injury statuses in words and colors a player can scan. Pure. */
export interface Injury {
  label: string
  /** Read aloud and shown on hover, for anyone who doesn't speak injury report. */ meaning: string
  tone: 'violet' | 'loss' | 'warn' | 'neutral'
}
const KNOWN: Record<string, Injury> = {
  ir: { label: 'IR', meaning: 'On injured reserve', tone: 'violet' },
  pup: { label: 'PUP', meaning: 'Physically unable to perform, not playing', tone: 'violet' },
  out: { label: 'Out', meaning: 'Ruled out of the next game', tone: 'loss' },
  sus: { label: 'Suspended', meaning: 'Suspended', tone: 'loss' },
  doubtful: { label: 'Doubtful', meaning: 'Unlikely to play in the next game', tone: 'loss' },
  questionable: { label: 'Questionable', meaning: 'May not play in the next game', tone: 'warn' },
  na: { label: 'Not active', meaning: 'Not on the active roster', tone: 'neutral' },
}
/** A status nobody has seen before is shown as it came, never dropped. */
export function describeInjury(status: string | null | undefined): Injury | null {
  const s = status?.trim()
  return s ? (KNOWN[s.toLowerCase()] ?? { label: s, meaning: `Listed as ${s}`, tone: 'neutral' }) : null
}
