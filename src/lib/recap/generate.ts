/** Weekly recap, written from the numbers. No AI: every sentence is a template around a computed fact. */
import type { BoardRow } from '@/lib/scoring/board'
import { popularity } from '@/lib/scoring/board'
import { roundName } from '@/lib/season/config'

export type RecapBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'stat'; label: string; value: string; note?: string }
  | {
      type: 'table'
      rows: { rank: number; name: string; manager: string; round: number; total: number; move: number | null }[]
    }
export interface Recap {
  title: string
  summary: string
  body: RecapBlock[]
}

const f = (n: number) => n.toFixed(1)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const list = (a: string[]) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)

/** `board` must be built as of the end of `round`, with later rounds left out. */
export function generateRecap(board: BoardRow[], round: number): Recap | null {
  const rows = board.filter((r) => r.roster.length)
  if (!rows.length) return null
  const i = round - 1,
    name = round === 4 ? 'the Super Bowl' : `${roundName(round)} weekend`
  const byWeek = [...rows].sort((a, b) => b.rounds[i] - a.rounds[i]),
    hot = byWeek[0],
    cold = byWeek.at(-1)!
  const leaders = rows.filter((r) => r.rank === 1),
    leader = leaders[0],
    second = rows.find((r) => r.rank > 1)
  const lead = second ? leader.total - second.total : 0,
    body: RecapBlock[] = []

  if (round === 4) {
    body.push({
      type: 'paragraph',
      text:
        leaders.length > 1
          ? `${list(leaders.map((l) => l.team_name))} finished level on every tiebreaker and share the title with ${f(leader.total)} points.`
          : `${leader.team_name} wins it all with ${f(leader.total)} points${second ? `, ${leader.decidedBy ? `level with ${second.team_name} and ahead on the tiebreaker` : `${f(lead)} clear of ${second.team_name}`}` : ''}.`,
    })
  } else {
    body.push({
      type: 'paragraph',
      text: `${hot.team_name} put up ${f(hot.rounds[i])}, the best score of ${name}. ${leaders.length > 1 ? `${list(leaders.map((l) => l.team_name))} are tied at the top on ${f(leader.total)}.` : leader.id === hot.id ? `That is also good enough for first place${second ? ` by ${f(lead)}` : ''}.` : `${leader.team_name} still leads on ${f(leader.total)}${second ? `, ${f(lead)} up on ${second.team_name}` : ''}.`}`,
    })
  }
  body.push({
    type: 'table',
    rows: rows.map((r) => ({
      rank: r.rank,
      name: r.team_name,
      manager: r.manager_name,
      round: r.rounds[i],
      total: r.total,
      move: r.previousRank === null ? null : r.previousRank - r.rank,
    })),
  })

  const pool = popularity(rows).map((p) => ({
    ...p,
    pts: rows.flatMap((r) => r.roster).find((x) => x.player_id === p.player_id)!.rounds[i],
  }))
  const owners = (id: string) => rows.filter((r) => r.roster.some((p) => p.player_id === id)).map((r) => r.team_name)
  const played = pool.filter((p) => p.pts !== null) as ((typeof pool)[number] & { pts: number })[]
  const best = [...played].sort((a, b) => b.pts - a.pts || a.count - b.count)[0]
  if (best) {
    const own = owners(best.player_id)
    body.push(
      { type: 'heading', text: 'Who carried the load' },
      {
        type: 'stat',
        label: 'Top scorer',
        value: `${best.name}, ${f(best.pts)} points`,
        note:
          own.length === rows.length
            ? 'On every roster, so nobody gained an inch.'
            : own.length === 1
              ? `Only ${own[0]} had this one.`
              : `On ${own.length} of ${rows.length} rosters.`,
      },
    )
  }
  const gem = played.filter((p) => p.count === 1 && p.player_id !== best?.player_id).sort((a, b) => b.pts - a.pts)[0]
  if (gem && gem.pts >= 8)
    body.push({
      type: 'stat',
      label: 'Nobody else saw it',
      value: `${gem.name}, ${f(gem.pts)} points`,
      note: `${owners(gem.player_id)[0]} was the only team to take the chance.`,
    })
  const bust = played
    .filter((p) => p.share >= 0.4 && p.position !== 'DEF' && p.position !== 'K')
    .sort((a, b) => a.pts - b.pts)[0]
  if (bust && bust.pts < 8)
    body.push({
      type: 'stat',
      label: 'Popular, not productive',
      value: `${bust.name}, ${f(bust.pts)} points`,
      note: `${plural(bust.count, 'roster was', 'rosters were')} counting on more.`,
    })

  if (round > 1) {
    const moves = rows.filter((r) => r.previousRank !== null).map((r) => ({ r, d: r.previousRank! - r.rank })),
      up = [...moves].sort((a, b) => b.d - a.d)[0],
      down = [...moves].sort((a, b) => a.d - b.d)[0]
    const bits = [
      up?.d > 0 && `${up.r.team_name} climbed ${plural(up.d, 'spot')} to ${ordinal(up.r.rank)}`,
      down?.d < 0 && `${down.r.team_name} slid ${plural(-down.d, 'spot')} to ${ordinal(down.r.rank)}`,
    ].filter(Boolean) as string[]
    if (bits.length)
      body.push({ type: 'heading', text: 'On the move' }, { type: 'paragraph', text: `${bits.join('. ')}.` })
  }
  if (cold.id !== hot.id)
    body.push({ type: 'paragraph', text: `${cold.team_name} had the quietest week at ${f(cold.rounds[i])}.` })
  if (round < 4) {
    const max = Math.max(...rows.map((r) => r.remaining)),
      most = rows.filter((r) => r.remaining === max),
      min = Math.min(...rows.map((r) => r.remaining)),
      least = rows.filter((r) => r.remaining === min)
    body.push(
      { type: 'heading', text: 'What is left' },
      {
        type: 'paragraph',
        text:
          max === min
            ? `Every team has ${plural(max, 'player')} still alive.`
            : `${most.length > 3 ? `${most.length} teams lead` : `${list(most.map((r) => r.team_name))} ${most.length === 1 ? 'leads' : 'lead'}`} the way with ${plural(max, 'player')} still alive. ${least.length > 3 ? `${least.length} teams are` : `${list(least.map((r) => r.team_name))} ${least.length === 1 ? 'is' : 'are'}`} down to ${min}.`,
      },
    )
  }
  const title =
    round === 4
      ? leaders.length > 1
        ? 'A shared crown'
        : `${leader.team_name} takes the title`
      : leader.id === hot.id && leaders.length === 1
        ? `${leader.team_name} sets the pace`
        : `${hot.team_name} goes off, ${leaders.length > 1 ? 'and it is tied up top' : `${leader.team_name} holds on`}`
  return { title, summary: (body[0] as { text: string }).text, body }
}
export const ordinal = (n: number) => {
  const t = n % 100,
    s = t > 10 && t < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${s}`
}
