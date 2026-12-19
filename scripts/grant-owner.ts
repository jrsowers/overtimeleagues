/** Lets an account create leagues. Sign in once first, then: npm run grant:owner -- you@example.com */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

async function main() {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) throw new Error('Pass the email address you signed in with.')
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  })
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 })
  if (error) throw error
  const user = data.users.find((u) => u.email === email)
  if (!user) throw new Error('No account with that email yet. Sign in on the site first.')
  const { error: failed } = await db.from('profiles').upsert({ id: user.id, can_create_leagues: true })
  if (failed) throw failed
  console.log('Done. That account can now create leagues.')
}
main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
