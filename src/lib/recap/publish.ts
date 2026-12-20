import type { JsonValue } from '@/types/json'
import { ok, type Db } from '@/lib/sync/run'
import { loadSeason } from '@/lib/data/load'
import { roundComplete } from '@/lib/season/status'
import { loadAsOf } from './as-of'
import { readBody, type RecapBlock } from './blocks'
import { generateRecap } from './generate'

const calledIn = (body: RecapBlock[]) => body.find((b) => b.type === 'call')?.pick ?? null

/** Next-morning settle time, so a late stat correction lands before the story is written. */
const SETTLE_MS = 8 * 60 * 60_000

/** Writes any recap that is due. A written recap and the commissioner's note are never touched. */
export async function publishRecaps(db: Db, leagueId?: string, now = new Date()) {
  const q = db.from('leagues').select('*'),
    current = async () =>
      (ok(await db.from('seasons').select('year').eq('is_replay', false), 'seasons') ?? []).map((s) => s.year)
  // A league closed early still gets its last recap. Replayed seasons only get one when asked.
  const leagues = ok(await (leagueId ? q.eq('id', leagueId) : q.in('year', await current())), 'leagues') ?? []
  let written = 0
  for (const league of leagues) {
    const s = await loadSeason(db, league.year)
    const saved = ok(await db.from('recaps').select('round, source, body').eq('league_id', league.id), 'recaps') ?? [],
      have = new Set(saved.map((r) => r.round)),
      byHand = new Set(saved.filter((r) => r.source === 'written').map((r) => r.round)),
      calls = new Map(saved.map((r) => [r.round, calledIn(readBody(r.body))]))
    const due = [1, 2, 3, 4].filter(
      (r) =>
        roundComplete(r, s.games) &&
        !byHand.has(r) &&
        (leagueId ||
          (!have.has(r) &&
            s.games
              .filter((g) => g.round === r)
              .every((g) => g.final_at && now.getTime() - new Date(g.final_at).getTime() > SETTLE_MS))),
    )
    if (!due.length) continue
    const at = await loadAsOf(db, league, now, s)
    for (const round of due) {
      const recap = generateRecap(at.boardAt(round), round, {
        games: at.gamesAt(round),
        nicknames: new Map(s.teams.map((t) => [t.team, t.nickname])),
        seed: league.id,
        lastCall: calls.get(round - 1),
      })
      if (!recap) continue
      calls.set(round, calledIn(recap.body))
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
