/** Whoever holds the token in a recap email may turn those emails off or on for that one team. */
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
export async function saveRecapEmails(token: string, on: boolean) {
  if (!z.uuid().safeParse(token).success) return false
  const { data, error } = await serviceClient()
    .from('entries')
    .update({ recap_emails: on })
    .eq('email_token', token)
    .select('id')
  if (error) console.error('recap email setting:', error.message)
  return !!data?.length
}
