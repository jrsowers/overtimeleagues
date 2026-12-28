/**
 * Settings for one account:   npm run creators -- someone@example.com block|allow|recaps|no-recaps
 *   block, allow       whether they can create leagues (everyone can by default)
 *   recaps, no-recaps  whether Claude writes the recaps for leagues they run or play in
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

async function main() {
  const email = process.argv[2]?.trim().toLowerCase(),
    what = process.argv[3]
  const change = {
    block: { can_create_leagues: false },
    allow: { can_create_leagues: true },
    recaps: { hand_recaps: true },
    'no-recaps': { hand_recaps: false },
  }[what]
  if (!email || !change) throw new Error('usage: npm run creators -- <email> block|allow|recaps|no-recaps')
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  })
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const user = data.users.find((u) => u.email === email)
    if (user) {
      const { error: failed } = await db.from('profiles').upsert({ id: user.id, ...change })
      if (failed) throw failed
      return console.log(`Done: ${what}.`)
    }
    if (data.users.length < 1000) throw new Error('No account with that email.')
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
