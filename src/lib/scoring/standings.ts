/**
 * Standings, tiebreakers and prize money. Pure and deterministic.
 * Tiebreak: total, then Super Bowl score, then most players who appeared in the
 * Super Bowl, then a genuine tie that splits the money.
 */
export interface EntryScore {
  id: string
  rounds: [number, number, number, number]
  superBowlActive: number
}
export interface Standing extends EntryScore {
  total: number
  rank: number
  tied: boolean
  decidedBy: 'super-bowl-score' | 'super-bowl-players' | null
}

const cents = (x: number) => Math.round(x * 100)

export function rankEntries(entries: EntryScore[]): Standing[] {
  const rows = entries.map((e) => ({ ...e, total: e.rounds.reduce((t, r) => t + cents(r), 0) / 100 }))
  type Row = (typeof rows)[number]
  const cmp = (a: Row, b: Row) =>
    cents(b.total) - cents(a.total) || cents(b.rounds[3]) - cents(a.rounds[3]) || b.superBowlActive - a.superBowlActive
  rows.sort((a, b) => cmp(a, b) || a.id.localeCompare(b.id))
  let rank = 0
  return rows.map((r, i) => {
    const prev = rows[i - 1],
      next = rows[i + 1]
    if (!prev || cmp(prev, r) !== 0) rank = i + 1
    const rival = [prev, next].find((o) => o && cents(o.total) === cents(r.total) && cmp(o, r) !== 0)
    return {
      ...r,
      rank,
      tied: Boolean((prev && cmp(prev, r) === 0) || (next && cmp(next, r) === 0)),
      decidedBy: !rival
        ? null
        : cents(rival.rounds[3]) !== cents(r.rounds[3])
          ? 'super-bowl-score'
          : 'super-bowl-players',
    }
  })
}

/** Percent for each place. Every league saves its own when it's made; without one, up to $200 the winner takes it all; above that, 60/30/10. */
export const prizeSplit = (potCents: number, own?: number[] | null) =>
  own?.length ? own : potCents <= 20_000 ? [100] : [60, 30, 10]
/** The only splits a League Manager can choose from, by the owner's choice. */
export const PRIZE_SPLITS = [
  { value: '100', label: 'Winner Takes All' },
  { value: '60,30,10', label: 'Top Three Finishers' },
  { value: '45,25,15,10,5', label: 'Top Five Finishers' },
]
export const readSplit = (value: string) => value.split(',').map(Number)
/** What each place wins, first to last, when nobody ties. */
export const prizesFor = (potCents: number, split: number[]) => [
  ...payouts(
    split.map((_, i) => ({ id: String(i), rank: i + 1 })),
    potCents,
    split,
  ).values(),
]

/** Tied entries pool the prizes for the places they cover and share them evenly. Odd cents go to the earliest listed. */
export function payouts(
  standings: Pick<Standing, 'id' | 'rank'>[],
  potCents: number,
  own?: number[] | null,
): Map<string, number> {
  const out = new Map<string, number>()
  if (potCents <= 0 || !standings.length) return out
  const split = prizeSplit(potCents, own).slice(0, Math.max(1, standings.length))
  const prizes = split.map((p) => Math.floor((potCents * p) / 100))
  prizes[0] += potCents - prizes.reduce((a, b) => a + b, 0)
  for (let i = 0; i < standings.length;) {
    let j = i
    while (j < standings.length && standings[j].rank === standings[i].rank) j++
    const pool = prizes.slice(i, j).reduce((a, b) => a + b, 0),
      size = j - i,
      each = Math.floor(pool / size)
    if (pool > 0) for (let k = i; k < j; k++) out.set(standings[k].id, each + (k - i < pool - each * size ? 1 : 0))
    i = j
  }
  return out
}
