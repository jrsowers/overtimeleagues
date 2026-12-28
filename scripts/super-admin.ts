/**
 * Makes one account the Super Admin, or takes it away. This is the only way: no page or form can do it.
 *   npm run super-admin -- someone@example.com on|off
 * They need to have signed in once first.
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

async function main() {
  const email = process.argv[2]?.trim().toLowerCase(),
    what = process.argv[3]
  if (!email || !['on', 'off'].includes(what)) throw new Error('usage: npm run super-admin -- <email> on|off')
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  })
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const user = data.users.find((u) => u.email === email)
    if (user) {
      const { error: failed } = await db.from('profiles').upsert({ id: user.id, is_super_admin: what === 'on' })
      if (failed) throw failed
      return console.log(`Done. Super Admin is ${what} for that account.`)
    }
    if (data.users.length < 1000) throw new Error('No account with that email. Sign in on the site once first.')
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
