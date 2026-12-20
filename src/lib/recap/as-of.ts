/** A league as it stood at the end of any round, with later games and stats left out. Every recap starts here. */
import { loadBoardInput, loadSeason } from '@/lib/data/load'
import { isEligible } from '@/lib/payments/eligibility'
import { buildBoard, type BoardRow } from '@/lib/scoring/board'
import type { GameRow } from '@/lib/season/status'
import { ok, type Db } from '@/lib/sync/run'
import type { Database } from '@/types/supabase'
import type { RecapBlock } from './blocks'

type League = Database['public']['Tables']['leagues']['Row']
export async function loadAsOf(
  db: Db,
  league: League,
  now = new Date(),
  loaded?: Awaited<ReturnType<typeof loadSeason>>,
) {
  const s = loaded ?? (await loadSeason(db, league.year)),
    entries = (ok(await db.from('entries').select('*').eq('league_id', league.id), 'entries') ?? []).filter((e) =>
      isEligible(league, s.season, e, now.getTime()),
    ),
    input = await loadBoardInput(db, league, entries, s, 1),
    gamesAt = (round: number) => s.games.filter((g) => g.round <= round)
  return {
    season: s,
    gamesAt,
    boardAt: (round: number) =>
      buildBoard({
        ...input,
        round,
        games: gamesAt(round),
        stats: input.stats.filter((x) => x.round <= round),
        adjustments: input.adjustments.filter((x) => x.round <= round),
      }),
  }
}

export const standingsBlock = (rows: BoardRow[], round: number): RecapBlock => ({
  type: 'table',
  rows: rows.map((r) => ({
    rank: r.rank,
    name: r.team_name,
    manager: r.manager_name,
    round: r.rounds[round - 1],
    total: r.total,
    move: r.previousRank === null ? null : r.previousRank - r.rank,
  })),
})
export const gamesBlock = (games: GameRow[], round: number): RecapBlock => ({
  type: 'games',
  games: games
    .filter((g) => g.round === round && g.state === 'post' && g.home && g.away)
    .map((g) => ({
      home: g.home!,
      away: g.away!,
      home_score: g.home_score,
      away_score: g.away_score,
      ot: /OT/.test(g.detail ?? ''),
    })),
})
