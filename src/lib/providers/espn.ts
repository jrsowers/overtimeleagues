/** ESPN: schedule, live game state and playoff seeds. Unofficial endpoints, so every payload is parsed. */
import { z } from 'zod'
import type { Odds } from '@/lib/season/status'
import { getJson } from './http'

const BASE = 'https://site.api.espn.com/apis'
/** Canonical team codes follow Sleeper; ESPN differs only for Washington. */
export const canonicalTeam = (t: string) => (t === 'WSH' ? 'WAS' : t)
/** ESPN week 4 of the postseason is the Pro Bowl. */
export const ESPN_WEEK: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 5 }

const Line = z.union([z.string(), z.number()]).nullish(),
  Side = z.object({ moneyLine: Line }).nullish(),
  Price = z.object({ close: z.object({ odds: Line }).nullish() }).nullish()
/** The schedule and the odds endpoint carry the same bet, with the money line in two different places. */
const Bet = z.object({
  provider: z.object({ name: z.string().nullish() }).nullish(),
  spread: z.number().nullish(),
  overUnder: z.number().nullish(),
  homeTeamOdds: Side,
  awayTeamOdds: Side,
  moneyline: z.object({ home: Price, away: Price }).nullish(),
})
const Event = z.object({
  id: z.string(),
  date: z.string(),
  status: z.object({
    type: z.object({
      state: z.enum(['pre', 'in', 'post']),
      completed: z.boolean().nullish(),
      shortDetail: z.string().nullish(),
    }),
  }),
  competitions: z
    .array(
      z.object({
        timeValid: z.boolean().nullish(),
        // Nice to have. A surprise in here must never stop the scores.
        venue: z
          .object({
            fullName: z.string().nullish(),
            address: z
              .object({ city: z.string().nullish(), state: z.string().nullish(), country: z.string().nullish() })
              .nullish(),
          })
          .nullish()
          .catch(null),
        odds: z.array(z.unknown()).nullish().catch(null),
        competitors: z.array(
          z.object({
            homeAway: z.enum(['home', 'away']),
            winner: z.boolean().nullish(),
            score: z.string().nullish(),
            team: z.object({ abbreviation: z.string().nullish() }),
          }),
        ),
      }),
    )
    .min(1),
})
export interface Game {
  id: string
  round: number
  kickoff: string
  timeConfirmed: boolean
  home: string | null
  away: string | null
  home_score: number
  away_score: number
  state: 'pre' | 'in' | 'post'
  detail: string | null
  winner: string | null
  venue: string | null
  venue_city: string | null
  odds: Odds | null
}

const american = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return null
  const n = /^even$/i.test(String(v)) ? 100 : Number(v)
  return Number.isFinite(n) && n ? n : null
}
/** ESPN's spread is the home team's: below zero, the home team is favored. */
export function parseOdds(bets: unknown[] | null | undefined, home: string | null, away: string | null): Odds | null {
  for (const raw of bets ?? []) {
    const b = Bet.safeParse(raw).data
    if (!b || !home || !away) continue
    const o: Odds = {
      favorite: b.spread ? (b.spread < 0 ? home : away) : null,
      spread: typeof b.spread === 'number' ? Math.abs(b.spread) : null,
      over_under: b.overUnder || null,
      home_ml: american(b.moneyline?.home?.close?.odds ?? b.homeTeamOdds?.moneyLine),
      away_ml: american(b.moneyline?.away?.close?.odds ?? b.awayTeamOdds?.moneyLine),
      source: b.provider?.name ?? null,
    }
    if (o.spread !== null || o.over_under || o.home_ml) return o
  }
  return null
}
/** The closing line for one game. The schedule drops a game's odds once it kicks off; this keeps them. */
export async function fetchOdds(g: Game): Promise<Odds | null> {
  const r = z
    .object({ items: z.array(z.unknown()) })
    .safeParse(
      await getJson(
        `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/${g.id}/competitions/${g.id}/odds`,
      ),
    )
  return parseOdds(r.data?.items, g.home, g.away)
}

export function parseScoreboard(json: unknown, round: number): Game[] {
  const { events } = z.object({ events: z.array(Event) }).parse(json)
  return events.map((e) => {
    const c = e.competitions[0],
      side = (s: 'home' | 'away') => c.competitors.find((x) => x.homeAway === s)
    const code = (s: 'home' | 'away') => {
      const a = side(s)?.team.abbreviation
      return a && a !== 'TBD' ? canonicalTeam(a) : null
    }
    const winner = c.competitors.find((x) => x.winner)?.homeAway
    // A cancelled or postponed game can report "post" without being completed.
    const state = e.status.type.state === 'post' && e.status.type.completed === false ? 'pre' : e.status.type.state
    return {
      id: e.id,
      round,
      kickoff: new Date(e.date).toISOString(),
      timeConfirmed: c.timeValid === true,
      home: code('home'),
      away: code('away'),
      home_score: Number(side('home')?.score ?? 0) || 0,
      away_score: Number(side('away')?.score ?? 0) || 0,
      state,
      detail: e.status.type.shortDetail ?? null,
      winner: state === 'post' && winner ? code(winner) : null,
      venue: c.venue?.fullName ?? null,
      venue_city:
        [c.venue?.address?.city, c.venue?.address?.state ?? c.venue?.address?.country].filter(Boolean).join(', ') ||
        null,
      odds: parseOdds(c.odds, code('home'), code('away')),
    }
  })
}
export async function fetchRound(year: number, round: number): Promise<Game[]> {
  return parseScoreboard(
    await getJson(`${BASE}/site/v2/sports/football/nfl/scoreboard?dates=${year}&seasontype=3&week=${ESPN_WEEK[round]}`),
    round,
  )
}

export interface Seed {
  team: string
  name: string
  nickname: string
  conference: 'AFC' | 'NFC'
  seed: number
  has_bye: boolean
}
const Standings = z.object({
  children: z.array(
    z.object({
      abbreviation: z.enum(['AFC', 'NFC']),
      standings: z.object({
        entries: z.array(
          z.object({
            team: z.object({ abbreviation: z.string(), displayName: z.string(), name: z.string() }),
            stats: z.array(z.object({ name: z.string().optional(), value: z.number().optional() })),
          }),
        ),
      }),
    }),
  ),
})
export function parseSeeds(json: unknown): Seed[] {
  return Standings.parse(json)
    .children.flatMap((c) =>
      c.standings.entries.map((e) => {
        const seed = e.stats.find((s) => s.name === 'playoffSeed')?.value ?? 99
        return {
          team: canonicalTeam(e.team.abbreviation),
          name: e.team.displayName,
          nickname: e.team.name,
          conference: c.abbreviation,
          seed,
          has_bye: seed === 1,
        }
      }),
    )
    .filter((s) => s.seed <= 7)
}
export const fetchSeeds = async (year: number) =>
  parseSeeds(await getJson(`${BASE}/v2/sports/football/nfl/standings?season=${year}&seasontype=2`))

/**
 * The field is set only when ESPN's published Wild Card matchups and its seeds
 * describe the same 14 teams. Seeds alone move every week until the season ends.
 */
export function confirmedField(seeds: Seed[], wildCard: Game[]): Seed[] | null {
  if (seeds.length !== 14 || wildCard.length !== 6) return null
  const playing = new Set(wildCard.flatMap((g) => [g.home, g.away]).filter(Boolean))
  const expected = seeds.filter((s) => !s.has_bye)
  return playing.size === 12 && expected.length === 12 && expected.every((s) => playing.has(s.team)) ? seeds : null
}
