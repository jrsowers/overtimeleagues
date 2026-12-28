import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/types/supabase'

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!
/** Full database access. Only src/lib/data and the cron route may use it. */
export const serviceClient = () =>
  createClient<Database>(url(), process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

/** Knows who is signed in, and nothing else: its key has no table access. */
export async function sessionClient() {
  const store = await cookies()
  return createServerClient<Database>(url(), process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    // Page scripts never need the session, so they cannot read it. Same in proxy.ts.
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: process.env.VERCEL === '1', path: '/' },
    cookies: {
      getAll: () => store.getAll(),
      // Server Components cannot write cookies; proxy.ts refreshes the session instead.
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options))
        } catch {}
      },
    },
  })
}
