/** Slows down anyone hammering a form. Counting happens in the database, so it holds across servers. */
import 'server-only'
import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { serviceClient } from '@/lib/supabase/server'

/** Vercel sets this header itself, so a visitor cannot forge it. One IPv6 home holds many addresses, so use its first half. */
async function visitor() {
  const ip = (await headers()).get('x-real-ip') ?? 'local'
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip
}
/**
 * True when this visitor (or `who`, when given) has gone past `limit` tries.
 * Whole families share one address, so keep limits well above a party's worth.
 * If the count itself fails, let people through: a hiccup must not lock everyone out.
 */
export async function tooMany(what: string, limit: number, seconds: number, who?: string) {
  const id = createHmac('sha256', process.env.SUPABASE_SECRET_KEY!)
    .update(who ?? (await visitor()))
    .digest('base64url')
    .slice(0, 24)
  const { data, error } = await serviceClient().rpc('allow_try', {
    p_key: `${what}:${id}`,
    p_limit: limit,
    p_seconds: seconds,
  })
  if (error) console.error('rate limit:', error.message)
  return data === false
}
