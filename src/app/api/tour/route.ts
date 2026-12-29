import { NextResponse, type NextRequest } from 'next/server'
import { TOUR_COOKIE, TOUR_COOKIE_AGE, tourCookieDomain } from '@/lib/tour-cookie'

/** The roster builder calls this when Blitz's tour opens by itself, so it won't again. Knows nothing about who asked. */
export function POST(request: NextRequest) {
  const response = new NextResponse(null, { status: 204 })
  response.cookies.set(TOUR_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.VERCEL === '1',
    path: '/',
    maxAge: TOUR_COOKIE_AGE,
    domain: tourCookieDomain(request.headers.get('host') ?? '', process.env.NEXT_PUBLIC_APP_URL),
  })
  return response
}
