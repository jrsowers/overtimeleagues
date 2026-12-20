/**
 * Lists the real leagues whose latest finished round has no hand-written recap yet,
 * one "<slug> <round>" per line, or "nothing due". Changes nothing.
 *   npm run recap:due
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { loadAsOf } from '@/lib/recap/as-of'
import { roundToWrite } from '@/lib/recap/due'
import { ok } from '@/lib/sync/run'

const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
})
async function main() {
  const years = (ok(await db.from('seasons').select('year').eq('is_replay', false), 'seasons') ?? []).map(
      (s) => s.year,
    ),
    leagues = ok(await db.from('leagues').select('*').in('year', years), 'leagues') ?? []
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
