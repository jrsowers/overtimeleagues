import 'server-only'
import { cookies } from 'next/headers'
import { serviceClient } from '@/lib/supabase/server'
import { nextVisit, VISIT_COOKIE, VISIT_COOKIE_AGE, type VisitStep } from '@/lib/visit'
import { tourCookieDomain } from '@/lib/tour-cookie'

/** Adds these steps to today's totals. Counting may fail, and must never break the page that asked. */
export async function countVisit(ad: string, steps: VisitStep[]) {
  if (!steps.length) return true
  const { error } = await serviceClient().rpc('count_visit', { p_ad: ad, p_steps: steps })
  if (error) console.error('visit count:', error.message)
  return !error
}
/** Shared by the main site and the demo, because ads open the demo and the form is on the main site. */
export const visitCookie = (host: string) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.VERCEL === '1',
  path: '/',
  maxAge: VISIT_COOKIE_AGE,
  domain: tourCookieDomain(host, process.env.NEXT_PUBLIC_APP_URL),
})
/** Someone asked to start a league. Counts only for a browser that is already being counted. */
export async function countAsked(host: string) {
  const store = await cookies(),
    seen = store.get(VISIT_COOKIE)?.value
  if (!seen) return
  const v = nextVisit(seen, 'asked')
  if (await countVisit(v.ad, v.count)) store.set(VISIT_COOKIE, v.value, visitCookie(host))
}
