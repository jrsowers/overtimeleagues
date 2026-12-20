/**
 * Publishes a hand-written recap over the automatic one. Safe to re-run.
 *   npm run recap:save -- <league-slug> <round> <file.json>
 */
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { publishWritten } from '@/lib/recap/written'
import { ok } from '@/lib/sync/run'

const [slug, n, file] = process.argv.slice(2),
  round = Number(n)
if (!slug || ![1, 2, 3, 4].includes(round) || !file)
  throw new Error('usage: recap:save -- <league-slug> <round 1-4> <file.json>')
const draft = JSON.parse(readFileSync(file, 'utf8'))
const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
})
async function main() {
  const league = ok(await db.from('leagues').select('*').eq('slug', slug).single(), 'league')!
  await publishWritten(db, league, round, draft)
  console.log(`Saved "${draft.title}" for ${league.name}, round ${round}.`)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
