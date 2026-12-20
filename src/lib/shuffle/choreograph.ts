/**
 * Plans the standings scramble: who is on the board, what order they stand in at
 * each beat, and what each of them is doing. Pure, so the cartoon can never end
 * on standings that are wrong. The drawing is in components/league/standings-scramble.
 */
import { rankEntries } from '@/lib/scoring/standings'
import type { BoardRow } from '@/lib/scoring/board'

export interface ScrambleRow {
  id: string
  name: string
  /** Keeps a team in the same helmet it wears on the leaderboard. */ mascot: number
  from: number
  to: number
  mine: boolean
}
export type Role = 'climber' | 'faller' | 'coward' | 'regular'
export type Move = 'idle' | 'climb' | 'kicked' | 'shoved' | 'cower' | 'cheer' | 'kick'
export interface Actor extends ScrambleRow {
  role: Role
}
export interface Beat {
  ms: number
  order: string[]
  moves: Record<string, Move>
  line: string
}
export interface Scramble {
  cast: Actor[]
  beats: Beat[]
}

/**
 * Standings going into `round`, against where everyone stood a round earlier.
 * Nobody had points before Wild Card weekend, so the Divisional scramble starts
 * from how the rosters looked on paper: their players' regular seasons.
 */
export function scrambleRows(board: BoardRow[], round: number, mine: string | null): ScrambleRow[] {
  if (round < 2 || board.length < 2) return []
  const through = (n: number) =>
    new Map(
      rankEntries(
        board.map((r) => ({
          id: r.id,
          superBowlActive: 0,
          rounds: r.rounds.map((x, i) => (i < n ? x : 0)) as BoardRow['rounds'],
        })),
      ).map((r) => [r.id, r.rank]),
    )
  const paper = new Map([...board].sort((a, b) => b.onPaper - a.onPaper).map((r, i) => [r.id, i + 1])),
    from = round === 2 ? paper : through(round - 2),
    to = through(round - 1)
  return board.map((r) => ({
    id: r.id,
    name: r.team_name,
    mascot: r.mascot,
    from: from.get(r.id)!,
    to: to.get(r.id)!,
    mine: r.id === mine,
  }))
}

/** A big league would not fit on a phone, so the story is told by the people it happened to. */
function pickCast(rows: ScrambleRow[], max: number): ScrambleRow[] {
  if (rows.length <= max) return rows
  const by = (f: (r: ScrambleRow) => number) => [...rows].sort((a, b) => f(a) - f(b)),
    top = by((r) => r.to),
    risers = by((r) => r.to - r.from),
    fallers = by((r) => r.from - r.to),
    still = by((r) => Math.abs(r.to - r.from) * 100 + r.to),
    cast = new Set<ScrambleRow>(rows.filter((r) => r.mine))
  for (const r of [...top.slice(0, 3), top.at(-1)!]) cast.add(r)
  for (let i = 0; cast.size < max && i < rows.length; i++)
    for (const r of [risers[i], fallers[i], still[i]]) if (cast.size < max) cast.add(r)
  return rows.filter((r) => cast.has(r))
}

const ord = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`

export function choreograph(all: ScrambleRow[], max = 10): Scramble | null {
  if (all.length < 2) return null
  const rows = pickCast(all, max),
    start = [...rows].sort((a, b) => a.from - b.from || a.to - b.to).map((r) => r.id),
    end = [...rows].sort((a, b) => a.to - b.to || a.from - b.from).map((r) => r.id),
    at = (o: string[], id: string) => o.indexOf(id),
    shift = (r: ScrambleRow) => at(end, r.id) - at(start, r.id)
  const faller = [...rows]
      .filter((r) => shift(r) > 0 && r.to > r.from)
      .sort((a, b) => b.to - b.from - (a.to - a.from))[0],
    climbers = [...rows]
      .filter((r) => shift(r) < 0 && r.to < r.from)
      .sort((a, b) => a.to - a.from - (b.to - b.from))
      .slice(0, 3),
    cowards = [...rows]
      .filter((r) => r.to !== 1 && r.id !== faller?.id && !climbers.includes(r) && Math.abs(r.to - r.from) <= 1)
      .sort((a, b) => Math.abs(shift(a)) - Math.abs(shift(b)) || b.to - a.to)
      .slice(0, 3),
    role = (r: ScrambleRow): Role =>
      r.id === faller?.id ? 'faller' : climbers.includes(r) ? 'climber' : cowards.includes(r) ? 'coward' : 'regular'
  const cast = rows.map((r) => ({ ...r, role: role(r) })),
    of = new Map(cast.map((a) => [a.id, a])),
    star = climbers[0],
    leader = of.get(end[0])!,
    beats: Beat[] = []

  const add = (ms: number, order: string[], line: string, extra: Record<string, Move> = {}) => {
    const prev = beats.at(-1)?.order ?? order
    beats.push({
      ms,
      order,
      line,
      moves: Object.fromEntries(
        cast.map((a) => {
          const d = at(order, a.id) - at(prev, a.id)
          return [a.id, extra[a.id] ?? (a.role === 'coward' ? 'cower' : d < 0 ? 'climb' : d > 0 ? 'shoved' : 'idle')]
        }),
      ),
    })
  }
  /** Neighbors trade places, skipping anyone who is hiding. */
  const scuffle = (o: string[], first: number) => {
    const out = [...o]
    for (let i = first; i + 1 < out.length; i += 2)
      if (of.get(out[i])!.role !== 'coward' && of.get(out[i + 1])!.role !== 'coward')
        [out[i], out[i + 1]] = [out[i + 1], out[i]]
    return out
  }
  /** Everyone heads for the finish at their own pace: 0 is the start, 1 is home. */
  const along = (pace: (a: Actor) => number) =>
    cast
      .map((a) => ({ id: a.id, k: at(start, a.id) + shift(a) * pace(a), home: at(end, a.id) }))
      .sort((a, b) => a.k - b.k || a.home - b.home)
      .map((x) => x.id)

  add(2900, start, 'Places, everybody! And somebody tell them this is a contact sport.')
  add(2500, scuffle(start, 0), 'Ohhh, we’ve got shoving! We’ve got shoving early!')
  const mid = along((a) => (a.role === 'climber' ? 0.55 : a.role === 'faller' ? 0.1 : 0))
  if (star) add(2900, mid, `${star.name} is coming through! COULD! GO! ALL! THE! WAY!`)
  else add(2900, scuffle(start, 1), 'Everybody is swinging and nobody is moving. I love this league.')
  if (faller) {
    const boot = along((a) => (a.role === 'faller' ? 1 : a.role === 'climber' ? 0.8 : 0.4)),
      was = at(beats.at(-1)!.order, faller.id),
      kicker = boot.find(
        (id) => id !== faller.id && of.get(id)!.role !== 'coward' && at(boot, id) >= Math.min(was, boot.length - 2),
      )
    add(3200, boot, `And there’s the boot! DOWN GOES ${faller.name.toUpperCase()}!`, {
      [faller.id]: 'kicked',
      ...(kicker ? { [kicker]: 'kick' as const } : {}),
    })
  }
  if (cowards.length)
    add(2900, scuffle(beats.at(-1)!.order, 0), `Meanwhile, ${cowards[0].name} is hoping nobody looks over here.`)
  add(2000, end, 'And there’s the whistle!')
  add(
    4600,
    end,
    leader.from === 1
      ? `${leader.name} took everybody’s best shot and is still standing in first!`
      : `${leader.name} takes over the top spot, up from ${ord(leader.from)}!`,
    Object.fromEntries(cast.map((a) => [a.id, a.id === leader.id || a.role === 'climber' ? 'cheer' : 'idle'])),
  )
  return { cast, beats }
}
