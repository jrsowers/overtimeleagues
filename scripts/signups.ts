/**
 * Saves everyone on the homepage list to .data/signups.csv, which git ignores: npm run signups
 * The file holds real people's names and addresses, so it must never enter the repo.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { readAll } from '@/lib/sync/run'

/** A leading = + - or @ would run as a formula when the file is opened in a spreadsheet. */
const cell = (s: string | null) => `"${(s ?? '').replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`
async function main() {
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  })
  const rows = await readAll(
    (a, b) => db.from('signups').select('name, email, created_at, notified_at').order('created_at').range(a, b),
    'signups',
  )
  mkdirSync('.data', { recursive: true })
  writeFileSync(
    '.data/signups.csv',
    [
      'name,email,signed up,notified',
      ...rows.map((r) => [r.name, r.email, r.created_at, r.notified_at].map(cell).join()),
    ].join('\n') + '\n',
  )
  console.log(`${rows.length} people saved to .data/signups.csv`)
}
main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
