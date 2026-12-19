/** Run one sync by hand: npm run sync [-- live] */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { runSync } from '@/lib/sync/run'
const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
})
runSync(db, Number(process.env.SEASON ?? 2026), process.argv.includes('live') ? 'live' : 'routine').then((r) => {
  console.log(JSON.stringify(r))
  process.exit(r.ok ? 0 : 1)
})
