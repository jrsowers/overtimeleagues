/** Where the postseason stands, derived only from games. Pure. */
import { ROUNDS, type Round } from './config'

/** A bookmaker's view of a game, shown for interest only. Money lines are American odds. */
export interface Odds {
  /** Null when neither side is favored. */ favorite: string | null
  spread: number | null
  over_under: number | null
  home_ml: number | null
  away_ml: number | null
  source: string | null
}
export interface GameRow {
  id: string
  round: number
  kickoff: string
  home: string | null
  away: string | null
  home_score: number
  away_score: number
  state: 'pre' | 'in' | 'post'
  detail: string | null
  winner: string | null
  final_at?: string | null
  venue?: string | null
  venue_city?: string | null
  odds?: Odds | null
}
export type TeamStatus = 'alive' | 'bye' | 'playing' | 'played' | 'eliminated'

/** Round each team was knocked out in. Teams not listed are alive. */
export function eliminations(games: GameRow[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const g of games)
    if (g.state === 'post' && g.winner && g.home && g.away) out.set(g.winner === g.home ? g.away : g.home, g.round)
  return out
}

export function teamStatus(team: string, round: number, games: GameRow[], hasBye: boolean): TeamStatus {
  const out = eliminations(games).get(team)
  if (out !== undefined && out < round) return 'eliminated'
  if (round === 1 && hasBye) return 'bye'
  const g = games.find((x) => x.round === round && (x.home === team || x.away === team))
  if (!g || g.state === 'pre') return 'alive'
  return g.state === 'in' ? 'playing' : out === round ? 'eliminated' : 'played'
}

/** A round is complete only when every game in it exists and is final. */
export const GAMES_IN_ROUND: Record<number, number> = { 1: 6, 2: 4, 3: 2, 4: 1 }
export const roundComplete = (round: number, games: GameRow[]) => {
  const g = games.filter((x) => x.round === round)
  return g.length === GAMES_IN_ROUND[round] && g.every((x) => x.state === 'post')
}

/** The first round still to be finished; the Super Bowl once everything is over. */
export function currentRound(games: GameRow[]): Round {
  return ROUNDS.find((r) => !roundComplete(r.round, games))?.round ?? 4
}
export const seasonOver = (games: GameRow[]) => roundComplete(4, games)
export const anyLive = (games: GameRow[]) => games.some((g) => g.state === 'in')

/** What a tile says once a game has begun: "Q3 5:32", "Halftime", "FINAL". ESPN sends "5:32 - 3rd". */
export function gameClock(g: Pick<GameRow, 'state' | 'detail'>): string {
  if (g.state === 'pre') return ''
  if (g.state === 'post') return 'FINAL'
  const d = g.detail?.trim() ?? '',
    quarter = (q: string) => (/ot$/i.test(q) ? q.toUpperCase() : `Q${q[0]}`),
    clock = /^(\d{1,2}:\d{2}) - (\d(?:st|nd|rd|th)|\d?OT)$/i.exec(d),
    end = /^End of (\d(?:st|nd|rd|th)|\d?OT)$/i.exec(d)
  if (clock) return `${quarter(clock[2])} ${clock[1]}`
  if (end) return `End of ${quarter(end[1])}`
  return d || 'Live'
}
