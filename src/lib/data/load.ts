/** Reads everything a league page needs. No access checks here: callers in access.ts decide who may see it. */
import { readAll, ok, type Db } from '@/lib/sync/run'
import { buildBoard, type BoardInput, type BoardRow } from '@/lib/scoring/board'
import type { GameRow } from '@/lib/season/status'
import type { Tables } from '@/types/supabase'

export type League = Tables<'leagues'>
export type Season = Tables<'seasons'>
export type Entry = Tables<'entries'>
export type Team = Tables<'playoff_teams'>

export async function loadSeason(db: Db, year: number) {
  const [season, games, teams] = await Promise.all([
    db.from('seasons').select('*').eq('year', year).single(),
    db.from('games').select('*').eq('year', year).order('kickoff'),
    db.from('playoff_teams').select('*').eq('year', year).order('conference').order('seed'),
  ])
  return {
    season: ok(season, 'season')!,
    games: (ok(games, 'games') ?? []) as GameRow[],
    teams: ok(teams, 'teams') ?? [],
  }
}

export async function loadBoardInput(
  db: Db,
  league: League,
  entries: (Entry & { mascot?: number })[],
  s: { games: GameRow[]; teams: Team[] },
  round: number,
): Promise<BoardInput> {
  const ids = entries.map((e) => e.id)
  if (!ids.length)
    return { entries: [], picks: [], players: [], stats: [], adjustments: [], games: s.games, teams: s.teams, round }
  const [picks, adjustments] = await Promise.all([
    readAll(
      (a, b) =>
        db
          .from('entry_players')
          .select('entry_id, slot, player_id')
          .in('entry_id', ids)
          .order('entry_id')
          .order('slot')
          .range(a, b),
      'picks',
    ),
    readAll(
      (a, b) =>
        db.from('score_adjustments').select('entry_id, round, points').in('entry_id', ids).order('id').range(a, b),
      'adjustments',
    ),
  ])
  const pids = [...new Set(picks.map((p) => p.player_id))]
  // Long id lists overflow the query string, so ask in batches.
  const chunks = Array.from({ length: Math.ceil(pids.length / 100) }, (_, i) => pids.slice(i * 100, i * 100 + 100))
  const [players, stats] = await Promise.all([
    Promise.all(
      chunks.map(
        async (c) =>
          ok(
            await db
              .from('players')
              .select('player_id, full_name, position, team, injury_status, season_points')
              .eq('year', league.year)
              .in('player_id', c),
            'players',
          ) ?? [],
      ),
    ),
    Promise.all(
      chunks.map(
        async (c) =>
          ok(
            await db
              .from('player_stats')
              .select('round, player_id, points, appeared')
              .eq('year', league.year)
              .in('player_id', c),
            'stats',
          ) ?? [],
      ),
    ),
  ])
  return {
    entries,
    picks,
    players: players.flat(),
    stats: stats.flat(),
    adjustments,
    games: s.games,
    teams: s.teams,
    round,
  }
}
export const loadBoard = async (...a: Parameters<typeof loadBoardInput>): Promise<BoardRow[]> =>
  buildBoard(await loadBoardInput(...a))
