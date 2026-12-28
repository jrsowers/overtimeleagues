/** One request, for whoever holds the link from the Super Admin's email. */
import 'server-only'
import { z } from 'zod'
import { serviceClient } from '@/lib/supabase/server'
import { ok } from '@/lib/sync/run'

export async function getRequestByToken(token: string) {
  if (!z.uuid().safeParse(token).success) return null
  return ok(
    await serviceClient().from('league_requests').select('*').eq('review_token', token).maybeSingle(),
    'request',
  )
}
