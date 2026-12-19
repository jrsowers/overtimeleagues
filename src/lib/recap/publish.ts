import type { JsonValue } from '@/types/json'
import { ok, type Db } from '@/lib/sync/run'
import { loadBoardInput, loadSeason } from '@/lib/data/load'
import { buildBoard } from '@/lib/scoring/board'
import { roundComplete } from '@/lib/season/status'
import { generateRecap } from './generate'

/** Next-morning settle time, so a late stat correction lands before the story is written. */
const SETTLE_MS = 8 * 60 * 60_000

/** Writes any recap that is due. The commissioner's note is never touched. */
export async function publishRecaps(db: Db, leagueId?: string, now = new Date()) {
  let q = db.from('leagues').select('*')
  q = leagueId ? q.eq('id', leagueId) : q.is('finalized_at', null)
  const leagues = ok(await q, 'leagues') ?? []
  let written = 0
  for (const league of leagues) {
    const s = await loadSeason(db, league.year)
    const have = new Set(
      (ok(await db.from('recaps').select('round').eq('league_id', league.id), 'recaps') ?? []).map((r) => r.round),
    )
    const due = [1, 2, 3, 4].filter(
      (r) =>
        roundComplete(r, s.games) &&
        (leagueId ||
          (!have.has(r) &&
            s.games
              .filter((g) => g.round === r)
              .every((g) => g.final_at && now.getTime() - new Date(g.final_at).getTime() > SETTLE_MS))),
    )
    if (!due.length) continue
    const entries = ok(await db.from('entries').select('*').eq('league_id', league.id), 'entries') ?? []
    const input = await loadBoardInput(db, league, entries, s, 1)
    for (const round of due) {
      // As of that round: later games and stats do not exist yet.
      const board = buildBoard({
        ...input,
        round,
        games: s.games.filter((g) => g.round <= round),
        stats: input.stats.filter((x) => x.round <= round),
        adjustments: input.adjustments.filter((x) => x.round <= round),
      })
      const recap = generateRecap(board, round)
      if (!recap) continue
      ok(
        await db.from('recaps').upsert(
          {
            league_id: league.id,
            round,
            title: recap.title,
            summary: recap.summary,
            body: recap.body as unknown as JsonValue,
          },
          { onConflict: 'league_id,round' },
        ),
        'recap',
      )
      written++
    }
  }
  return written
}
