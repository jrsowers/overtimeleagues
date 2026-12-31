/** Proves the key that ships to browsers can read nothing from the live database: npm run verify:rls */
import { createClient } from '@supabase/supabase-js'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!,
  open = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)
const TABLES = [
  'profiles',
  'seasons',
  'playoff_teams',
  'players',
  'games',
  'player_stats',
  'leagues',
  'entries',
  'entry_players',
  'score_adjustments',
  'recaps',
  'audit_log',
  'sync_runs',
  'recap_emails',
  'signups',
  'rate_limits',
  'removed_members',
  'league_requests',
  'league_updates',
  'update_emails',
  'visit_counts',
]
async function main() {
  let bad = 0
  const nil = '00000000-0000-0000-0000-000000000000'
  for (const t of TABLES) {
    const r = await open.from(t).select('*').limit(1),
      w = await open.from(t).insert({}),
      ok = r.error?.code === '42501' && w.error?.code === '42501'
    if (!ok) {
      bad++
      console.log(`OPEN   ${t}: read ${r.error?.code ?? 'allowed'}, write ${w.error?.code ?? 'allowed'}`)
    }
  }
  for (const [fn, args] of [
    ['submit_roster', { p_entry: nil, p_actor: nil, p_slots: [] }],
    ['join_league', { p_code: 'x', p_user: nil, p_manager: 'x', p_team: 'x' }],
    ['allow_try', { p_key: 'x', p_limit: 1, p_seconds: 1 }],
    ['league_started', { p_league: nil }],
    ['claim_recap_emails', { p_recap: nil, p_limit: 1 }],
    ['claim_update_emails', { p_cap: 1 }],
    ['admin_leagues', { p_year: 1 }],
    ['super_admin_emails', {}],
    ['user_for_email', { p_email: 'x' }],
    ['league_lock_at', { p_league: nil }],
    ['count_visit', { p_ad: 'x', p_steps: [] }],
    ['admin_visits', {}],
    ['trigger_sync', {}],
  ] as const) {
    const { error } = await open.rpc(fn, args)
    if (!error || !['42501', 'PGRST202'].includes(error.code)) {
      bad++
      console.log(`OPEN   ${fn}(): ${error?.code ?? 'allowed'}`)
    }
  }
  console.log(bad ? `${bad} problem(s)` : `closed: ${TABLES.length} tables and 13 functions`)
  process.exit(bad ? 1 : 0)
}
main()
