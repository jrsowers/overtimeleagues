/** The Super Admin's reads. Everyone else gets a 404, so the page gives nothing away. */
import 'server-only'
import { notFound } from 'next/navigation'
import { serviceClient } from '@/lib/supabase/server'
import { ok, readAll } from '@/lib/sync/run'
import type { Updates } from '@/lib/limits'
import type { VisitStep } from '@/lib/visit'
import { requireViewer } from './access'

export interface AdminLeague {
  id: string
  slug: string
  name: string
  entry_fee_cents: number
  updates: Updates
  hand_recaps: boolean
  created_at: string
  manager: string | null
  manager_email: string | null
  teams: number
  rosters: number
}
/** One ad's totals over the last 90 days. A blank name is everyone who came another way. */
export type AdVisits = { ad: string } & Record<VisitStep, number>
export async function requireSuperAdmin() {
  const viewer = await requireViewer('/admin')
  if (!viewer.isSuperAdmin) notFound()
  return viewer
}
export async function getAdminData() {
  await requireSuperAdmin()
  const db = serviceClient(),
    season = ok(
      await db
        .from('seasons')
        .select('year')
        .eq('is_replay', false)
        .order('year', { ascending: false })
        .limit(1)
        .maybeSingle(),
      'season',
    ),
    [requests, leagues, visits] = await Promise.all([
      readAll(
        (a, b) => db.from('league_requests').select('*').order('created_at').order('email').range(a, b),
        'requests',
      ),
      season ? db.rpc('admin_leagues', { p_year: season.year }) : null,
      db.rpc('admin_visits'),
    ])
  return {
    year: season?.year ?? null,
    requests,
    visits: (ok(visits, 'visits') ?? []) as unknown as AdVisits[],
    leagues: ((leagues && ok(leagues, 'admin leagues')) ?? []) as unknown as AdminLeague[],
  }
}
