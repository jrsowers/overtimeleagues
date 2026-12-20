/**
 * Emails one league's recap to one address, exactly as the league would get it.
 * It is not recorded as sent, so it never uses up anyone's real copy.
 *   npm run recap:sample -- <league-slug> <round> <email>
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { recapEmail } from '@/lib/email/recap-email'
import { sendEmail } from '@/lib/email/resend'
import { readBody } from '@/lib/recap/blocks'
import { ok } from '@/lib/sync/run'

const [slug, n, to] = process.argv.slice(2),
  round = Number(n)
if (!slug || ![1, 2, 3, 4].includes(round) || !to?.includes('@'))
  throw new Error('usage: recap:sample -- <league-slug> <round 1-4> <email>')
const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
})
async function main() {
  const league = ok(await db.from('leagues').select('id, slug, name').eq('slug', slug).single(), 'league')!,
    recap = ok(await db.from('recaps').select('*').eq('league_id', league.id).eq('round', round).single(), 'recap')!,
    mail = recapEmail({
      site: 'https://overtimeleagues.com',
      league,
      recap: { ...recap, body: readBody(recap.body) },
      // Belongs to nobody, so a sample's stop link cannot switch off a real person's emails.
      token: crypto.randomUUID(),
    }),
    sent = await sendEmail(to, mail, `sample/${crypto.randomUUID()}`)
  if (!sent.ok) throw new Error(sent.error)
  console.log(`Sent "${mail.subject}" (${sent.id})`)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
