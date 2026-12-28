/**
 * Only leagues run or played in by someone the owner chose (npm run creators -- <email> recaps).
 * Everyone else keeps the automatic recap, so strangers can't queue up work here.
 *
 * Lists the real leagues whose latest finished round has no hand-written recap yet,
 * one "<slug> <round>" per line, or "nothing due". Changes nothing.
 *   npm run recap:due
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { loadAsOf } from '@/lib/recap/as-of'
import { roundToWrite } from '@/lib/recap/due'
import { ok, readAll } from '@/lib/sync/run'

const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
})
async function main() {
  const years = (ok(await db.from('seasons').select('year').eq('is_replay', false), 'seasons') ?? []).map(
      (s) => s.year,
    ),
    chosen = (ok(await db.from('profiles').select('id').eq('hand_recaps', true), 'people') ?? []).map((p) => p.id)
  if (!chosen.length) return console.log('nothing due')
  const theirs = new Set(
      (ok(await db.from('entries').select('league_id').in('user_id', chosen), 'teams') ?? []).map((e) => e.league_id),
    ),
    leagues = (
      await readAll((a, b) => db.from('leagues').select('*').in('year', years).order('id').range(a, b), 'leagues')
    ).filter((l) => theirs.has(l.id) || chosen.includes(l.commissioner_id ?? ''))
  let due = 0
  for (const league of leagues) {
    const at = await loadAsOf(db, league),
      recaps = ok(await db.from('recaps').select('round, source').eq('league_id', league.id), 'recaps') ?? [],
      round = roundToWrite(at.season.games, recaps, new Date())
    // A league where nobody has a roster has nothing to write about.
    if (!round || !at.boardAt(round).some((r) => r.roster.length)) continue
    console.log(`${league.slug} ${round}`)
    due++
  }
  if (!due) console.log('nothing due')
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
