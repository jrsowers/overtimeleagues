import type { JsonValue } from '@/types/json'
import { ok, readAll, type Db } from '@/lib/sync/run'
import { loadSeason, type League } from '@/lib/data/load'
import { roundComplete } from '@/lib/season/status'
import { loadAsOf } from './as-of'
import { readBody, type RecapBlock } from './blocks'
import { generateRecap } from './generate'

const calledIn = (body: RecapBlock[]) => body.find((b) => b.type === 'call')?.pick ?? null

/** Next-morning settle time, so a late stat correction lands before the story is written. */
const SETTLE_MS = 8 * 60 * 60_000

/** Writes any recap that is due. A written recap and the commissioner's note are never touched. */
export async function publishRecaps(db: Db, leagueId?: string, now = new Date()) {
  // A league closed early still gets its last recap. Replayed seasons only get one when asked.
  const years = (ok(await db.from('seasons').select('year').eq('is_replay', false), 'seasons') ?? []).map(
      (s) => s.year,
    ),
    all = await readAll((a, b) => {
      const q = db.from('leagues').select('*')
      return (leagueId ? q.eq('id', leagueId) : q.in('year', years)).order('id').range(a, b)
    }, 'leagues'),
    // Nobody has a roster in most abandoned leagues, so there is nothing to write about.
    playing = new Set(
      (
        await readAll(
          (a, b) => db.from('entries').select('league_id').not('submitted_at', 'is', null).order('id').range(a, b),
          'entries',
        )
      ).map((e) => e.league_id),
    ),
    seasons = new Map<number, Awaited<ReturnType<typeof loadSeason>>>()
  let written = 0
  // A league set to manual updates gets none, unless this one was asked for by name.
  for (const league of all.filter((l) => playing.has(l.id) && (leagueId || l.updates !== 'manual')))
    try {
      const s = seasons.get(league.year) ?? (await loadSeason(db, league.year))
      seasons.set(league.year, s)
      written += await publishLeague(db, league, s, Boolean(leagueId), now)
    } catch (e) {
      // One league's trouble must not cost the others their recap.
      if (leagueId) throw e
      console.error('recap for', league.id, e)
    }
  return written
}
async function publishLeague(
  db: Db,
  league: League,
  s: Awaited<ReturnType<typeof loadSeason>>,
  asked: boolean,
  now: Date,
) {
  let written = 0
  const saved = ok(await db.from('recaps').select('round, source, body').eq('league_id', league.id), 'recaps') ?? [],
    have = new Set(saved.map((r) => r.round)),
    byHand = new Set(saved.filter((r) => r.source === 'written').map((r) => r.round)),
    calls = new Map(saved.map((r) => [r.round, calledIn(readBody(r.body))]))
  const due = [1, 2, 3, 4].filter(
    (r) =>
      roundComplete(r, s.games) &&
      !byHand.has(r) &&
      (asked ||
        (!have.has(r) &&
          s.games
            .filter((g) => g.round === r)
            .every((g) => g.final_at && now.getTime() - new Date(g.final_at).getTime() > SETTLE_MS))),
  )
  if (!due.length) return 0
  const at = await loadAsOf(db, league, now, s),
    dueAt = (round: number) =>
      Math.max(...s.games.filter((g) => g.round === round).map((g) => new Date(g.final_at!).getTime())) + SETTLE_MS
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
          // When it was due, not when it was caught up, so switching recaps back on never emails old news.
          ...(asked ? {} : { published_at: new Date(dueAt(round)).toISOString() }),
        },
        { onConflict: 'league_id,round' },
      ),
      'recap',
    )
    written++
  }
  return written
}
