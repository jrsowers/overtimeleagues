/** Shape of an Overtime League. Everything else derives from these. */
export const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'] as const
export type Position = (typeof POSITIONS)[number]

export const ROSTER_SHAPE: Record<Position, number> = { QB: 2, RB: 4, WR: 4, TE: 2, K: 2, DEF: 2 }
export const SLOTS = POSITIONS.flatMap((p) => Array.from({ length: ROSTER_SHAPE[p] }, (_, i) => `${p}${i + 1}`))
export const ROSTER_SIZE = SLOTS.length
export const slotPosition = (slot: string) => slot.replace(/\d+$/, '') as Position

export const PLAYOFF_TEAM_COUNT = 14
export const MIN_PER_TEAM = 1
export const MAX_PER_TEAM = 2
export const LOCK_LEAD_MS = 60 * 60_000

export type Round = 1 | 2 | 3 | 4
export const ROUNDS: { round: Round; name: string; short: string; tagline: string }[] = [
  { round: 1, name: 'Wild Card', short: 'WC', tagline: 'Fourteen teams. Nobody is safe.' },
  { round: 2, name: 'Divisional', short: 'DIV', tagline: 'Eight left. The byes are over.' },
  { round: 3, name: 'Conference', short: 'CONF', tagline: 'Four left. Every catch counts.' },
  { round: 4, name: 'Super Bowl', short: 'SB', tagline: 'One game. Take it all.' },
]
export const roundName = (r: number) => ROUNDS[r - 1]?.name ?? `Round ${r}`
