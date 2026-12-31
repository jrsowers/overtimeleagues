import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { countVisit, visitCookie } from '@/lib/data/visits'
import { tooMany } from '@/lib/rate-limit'
import { nextVisit, VISIT_COOKIE } from '@/lib/visit'

const Body = z.object({ step: z.enum(['visit', 'builder', 'score', 'form']), ad: z.string().max(40) })

/** Counts a visitor's next step. Says nothing back, whatever happens. */
export async function POST(request: NextRequest) {
  const response = new NextResponse(null, { status: 204 }),
    { headers, cookies } = request
  // Not from our own pages, or a browser that asks not to be tracked, or a person who already has an account.
  if ((headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') return response
  if (headers.get('sec-gpc') === '1' || cookies.getAll().some((c) => c.name.startsWith('sb-'))) return response
  if (/bot|crawl|spider|preview/i.test(headers.get('user-agent') ?? '')) return response
  const body = Body.safeParse(await request.json().catch(() => null))
  if (!body.success) return response
  const v = nextVisit(cookies.get(VISIT_COOKIE)?.value, body.data.step, body.data.ad)
  // Nothing new to count, so nothing to write.
  if (!v.count.length || (await tooMany('visit', 60, 3600))) return response
  if (await countVisit(v.ad, v.count))
    response.cookies.set(VISIT_COOKIE, v.value, visitCookie(headers.get('host') ?? ''))
  return response
}
