import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { crossSite, DEMO_PAGE, isDemoHome } from '@/lib/demo'

/** Sends people to the right site, demo or main, and keeps the session cookie fresh. Not an access check: every page and action verifies for itself. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl,
    host = request.headers.get('host'),
    away = crossSite(host, pathname, process.env.NEXT_PUBLIC_APP_URL)
  if (away) return NextResponse.redirect(away + search)
  // Nobody is ever signed in on the demo site, so there is no session to refresh.
  if (isDemoHome(host, pathname)) return NextResponse.rewrite(new URL(DEMO_PAGE, request.url))
  // So someone who follows a link into a league while signed out lands on that same page after signing in.
  request.headers.set('x-path', pathname)
  let response = NextResponse.next({ request })
  if (!request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) return response
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { httpOnly: true, sameSite: 'lax', secure: process.env.VERCEL === '1', path: '/' },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )
  await supabase.auth.getUser()
  return response
}
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|brand/|video/|api/|favicon.ico|icon|apple-icon|.*\\.(?:png|jpg|svg|webp|txt|xml)$).*)',
  ],
}
