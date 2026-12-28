/** Whoever holds the token in a recap email may turn them off for that one team. Turning them on takes its owner. */
import 'server-only'
import { z } from 'zod'
import { serviceClient } from '@/lib/supabase/server'

export async function getRecapEmails(token: string) {
  if (!z.uuid().safeParse(token).success) return null
  const { data } = await serviceClient()
    .from('entries')
    .select('team_name, recap_emails, leagues(name, slug)')
    .eq('email_token', token)
    .maybeSingle()
  return data
}
export async function saveRecapEmails(token: string, on: boolean, owner?: string) {
  if (!z.uuid().safeParse(token).success || (on && !owner)) return false
  const q = serviceClient().from('entries').update({ recap_emails: on }).eq('email_token', token),
    { data, error } = await (owner ? q.eq('user_id', owner) : q).select('id')
  if (error) console.error('recap email setting:', error.message)
  return !!data?.length
}
