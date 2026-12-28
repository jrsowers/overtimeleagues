/** Who is asking, and what they may see. Every page and action goes through here. */
import 'server-only'
import { cache } from 'react'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { serviceClient, sessionClient } from '@/lib/supabase/server'
import { ok, readAll } from '@/lib/sync/run'
import { LOCK_LEAD_MS, type Position } from '@/lib/season/config'
import type { Stats } from '@/lib/scoring/rules'
import { seasonLine } from '@/lib/scoring/season'
import { isEligible, paymentsClosed } from '@/lib/payments/eligibility'
import { dealMascots } from '@/lib/mascots'
import { currentRound, seasonOver } from '@/lib/season/status'
import { CLOSED } from '@/lib/league-closed'
import { MAX_TEAMS, type Updates } from '@/lib/limits'
import { loadBoard, loadSeason, type Entry } from './load'

export const getViewer = cache(async () => {
  const { data } = await (await sessionClient()).auth.getUser()
  if (!data.user) return null
  const db = serviceClient()
  let profile = ok(await db.from('profiles').select('*').eq('id', data.user.id).maybeSingle(), 'profile')
  if (!profile) profile = ok(await db.from('profiles').upsert({ id: data.user.id }).select().single(), 'profile')!
  return {
    id: data.user.id,
    email: data.user.email ?? '',
    name: profile.display_name,
    isSuperAdmin: profile.is_super_admin,
  }
})
export type Viewer = NonNullable<Awaited<ReturnType<typeof getViewer>>>
export async function requireViewer(next: string): Promise<Viewer> {
  return (await getViewer()) ?? redirect(`/login?next=${encodeURIComponent(next)}`)
}

/** Approval belongs to the email address, whether it came before or after the account. */
export const getMyRequest = cache(async (viewer: Viewer) => {
  if (!viewer.email) return null
  return ok(
    await serviceClient()
      .from('league_requests')
      // Never the review token: it approves the request, and this reaches the applicant's browser.
      .select(
        'status, name, proof, heard, league_name, teams, money, fee_cents, pay_by, pay_other, team_name, set_up_at',
      )
      .eq('email', viewer.email.toLowerCase())
      .maybeSingle(),
    'request',
  )
})
export type MyRequest = NonNullable<Awaited<ReturnType<typeof getMyRequest>>>
export const mayCreate = async (viewer: Viewer) =>
  viewer.isSuperAdmin || (await getMyRequest(viewer))?.status === 'approved'

/** League, season and the viewer's standing in it. Outsiders get the same 404 as a league that does not exist. */
export const getLeague = cache(async (slug: string) => {
  const db = serviceClient(),
    viewer = await getViewer()
  const league = ok(await db.from('leagues').select('*').eq('slug', slug).maybeSingle(), 'league')
  if (!league) notFound()
  const entries =
    ok(await db.from('entries').select('*').eq('league_id', league.id).order('created_at'), 'entries') ?? []
  const mine = viewer ? (entries.find((e) => e.user_id === viewer.id) ?? null) : null
  // The Super Admin can step in for any League Manager, under the same locks. Rosters stay hidden from both.
  const runsIt = Boolean(viewer && league.commissioner_id === viewer.id),
    asSuperAdmin = Boolean(viewer?.isSuperAdmin && !runsIt && league.visibility !== 'public'),
    isCommissioner = runsIt || asSuperAdmin
  if (league.visibility !== 'public' && !mine && !isCommissioner) {
    if (!viewer) redirect(`/login?next=${encodeURIComponent((await headers()).get('x-path') ?? `/l/${slug}`)}`)
    notFound()
  }

  const s = await loadSeason(db, league.year)
  const kickoffLock = s.season.first_kickoff ? new Date(s.season.first_kickoff).getTime() - LOCK_LEAD_MS : null
  const lockMs =
    kickoffLock === null
      ? league.lock_at
        ? new Date(league.lock_at).getTime()
        : null
      : Math.min(kickoffLock, league.lock_at ? new Date(league.lock_at).getTime() : Infinity)
  const locked = lockMs !== null && s.season.teams_set_at !== null && Date.now() >= lockMs
  return {
    league,
    ...s,
    viewer,
    mine,
    isCommissioner,
    asSuperAdmin,
    updates: league.updates as Updates,
    /** The public demo shows its settings to everyone, switched off. */
    paymentsClosed: paymentsClosed(s.season),
    previewSettings: league.visibility === 'public' && s.season.is_replay && !isCommissioner,
    latestLock: kickoffLock === null ? null : new Date(kickoffLock).toISOString(),
    locked,
    open: s.season.teams_set_at !== null && s.season.first_kickoff !== null && !locked && !league.finalized_at,
    lockAt: lockMs === null ? null : new Date(lockMs).toISOString(),
    round: currentRound(s.games),
    over: seasonOver(s.games),
    entries: entries.map((e) => ({
      ...publicEntry(e),
      eligible: isEligible(league, s.season, e),
      paidLate: Boolean(league.entry_fee_cents && e.paid_at && paymentsClosed(s.season, new Date(e.paid_at).getTime())),
    })),
  }
})
export type LeagueView = Awaited<ReturnType<typeof getLeague>>

/** Drafts and user ids never leave this file except to their owner. */
const publicEntry = (e: Entry) => ({
  id: e.id,
  team_name: e.team_name,
  manager_name: e.manager_name,
  submitted: e.submitted_at !== null,
  paid: e.paid,
  created_at: e.created_at,
})

/** Every eligible team's roster and scores. Empty until lock, whoever is asking, commissioner included. */
export const getBoard = cache(async (slug: string) => {
  const v = await getLeague(slug)
  if (!v.locked) return []
  const db = serviceClient(),
    mascots = dealMascots(v.entries),
    entries =
      ok(
        await db.from('entries').select('*').eq('league_id', v.league.id).not('submitted_at', 'is', null),
        'entries',
      ) ?? []
  return loadBoard(
    db,
    v.league,
    entries.filter((e) => isEligible(v.league, v.season, e)).map((e) => ({ ...e, mascot: mascots.get(e.id) ?? 0 })),
    v,
    v.round,
  )
})

export async function getPool(year: number) {
  const db = serviceClient()
  const rows = await readAll(
    (a, b) =>
      db
        .from('players')
        .select('player_id, full_name, position, team, injury_status, season_points, season_stats, updated_at')
        .eq('year', year)
        .eq('available', true)
        .order('season_points', { ascending: false })
        .order('player_id')
        .range(a, b),
    'pool',
  )
  return rows.map(({ season_stats, ...p }) => ({ ...p, ...seasonLine(p.position as Position, season_stats as Stats) }))
}
export async function getMyPicks(entryId: string) {
  return (
    ok(await serviceClient().from('entry_players').select('slot, player_id').eq('entry_id', entryId), 'my picks') ?? []
  )
}
/** None in a league that chose manual updates. They are kept, so switching back brings them back. */
export async function getRecaps(league: { id: string; updates: string }) {
  if (league.updates === 'manual') return []
  return (
    ok(
      await serviceClient().from('recaps').select('*').eq('league_id', league.id).order('round', { ascending: false }),
      'recaps',
    ) ?? []
  )
}
export async function getUpdates(leagueId: string) {
  return (
    ok(
      await serviceClient()
        .from('league_updates')
        .select('id, subject, body, author_name, created_at')
        .eq('league_id', leagueId)
        .order('created_at', { ascending: false })
        .limit(50),
      'updates',
    ) ?? []
  )
}
export const getLastSync = cache(
  async () =>
    ok(
      await serviceClient()
        .from('sync_runs')
        .select('finished_at')
        .eq('ok', true)
        .order('finished_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      'sync',
    )?.finished_at ?? null,
)
/** The season new leagues belong to. Null once its rosters have locked: a league made then could never be joined. */
export async function getOpenSeason() {
  const s = ok(
    await serviceClient()
      .from('seasons')
      .select('*')
      .eq('is_replay', false)
      .order('year', { ascending: false })
      .limit(1)
      .maybeSingle(),
    'season',
  )
  return s && !paymentsClosed(s, Date.now() + LOCK_LEAD_MS) ? s : null
}
export const getMyLeagues = cache(async (viewer: Viewer) => {
  const db = serviceClient()
  const [joined, run] = await Promise.all([
    db
      .from('entries')
      .select('team_name, submitted_at, leagues(id, slug, name, year, finalized_at)')
      .eq('user_id', viewer.id),
    db.from('leagues').select('id, slug, name, year, finalized_at').eq('commissioner_id', viewer.id),
  ])
  const out = new Map<
    string,
    { slug: string; name: string; year: number; final: boolean; team: string | null; submitted: boolean; runs: boolean }
  >()
  for (const e of ok(joined, 'my entries') ?? [])
    if (e.leagues)
      out.set(e.leagues.id, {
        slug: e.leagues.slug,
        name: e.leagues.name,
        year: e.leagues.year,
        final: e.leagues.finalized_at !== null,
        team: e.team_name,
        submitted: e.submitted_at !== null,
        runs: false,
      })
  for (const l of ok(run, 'my leagues') ?? [])
    out.set(l.id, {
      ...(out.get(l.id) ?? { team: null, submitted: false }),
      slug: l.slug,
      name: l.name,
      year: l.year,
      final: l.finalized_at !== null,
      runs: true,
    })
  return [...out.values()].sort((a, b) => b.year - a.year || a.name.localeCompare(b.name))
})
export async function getInvite(code: string) {
  const db = serviceClient(),
    l = ok(
      await db
        .from('leagues')
        .select(
          'id, slug, name, year, entry_fee_cents, payment_note, finalized_at, lock_at, joining_open, max_teams, prize_split, payment_methods',
        )
        .eq('invite_code', code)
        .maybeSingle(),
      'invite',
    )
  if (!l) return null
  const [{ data: lockAt }, season, count] = await Promise.all([
    db.rpc('league_lock_at', { p_league: l.id }),
    db.from('seasons').select('*').eq('year', l.year).single(),
    db.from('entries').select('id', { count: 'exact', head: true }).eq('league_id', l.id),
  ])
  const teams = count.count ?? 0
  const closed: keyof typeof CLOSED | null =
    l.finalized_at !== null || (lockAt !== null && Date.now() >= new Date(lockAt).getTime())
      ? 'locked'
      : !l.joining_open
        ? 'paused'
        : teams >= (l.max_teams ?? MAX_TEAMS)
          ? 'full'
          : null
  return { ...l, closed, lockAt: lockAt as string | null, teams, season: ok(season, 'season')! }
}
export interface CommishData {
  invite: string
  /** Messages so far. A new one empties the form. */ sent: number
  /** The last few messages, and how far their emails have got. */
  messages: { id: string; subject: string; created_at: string; emailed: number; waiting: number }[]
  /** False once the Super Admin has taken this manager's approval away. */ canMessage: boolean
  /** Who a group message reaches, and how many have turned league emails off. */ reach: { on: number; off: number }
  log: { id: number; action: string; created_at: string }[]
  payments: {
    id: string
    paid_at: string | null
    paid_via: string | null
    paid_note: string | null
    claimed_at: string | null
    claimed_via: string | null
  }[]
}
/** The league, for its settings: only its manager and the Super Admin, plus a preview in the demo. */
export async function getManagedLeague(slug: string) {
  const v = await getLeague(slug)
  if (!v.isCommissioner && !v.previewSettings) notFound()
  return v
}
export async function getCommishData(slug: string): Promise<CommishData> {
  const v = await getLeague(slug)
  if (!v.isCommissioner) notFound()
  const db = serviceClient()
  const [log, pay, sent] = await Promise.all([
    db
      .from('audit_log')
      .select('id, action, created_at')
      .eq('league_id', v.league.id)
      .order('created_at', { ascending: false })
      .limit(15),
    db
      .from('entries')
      .select('id, paid_at, paid_via, paid_note, claimed_at, claimed_via, user_id, recap_emails, created_at')
      .eq('league_id', v.league.id),
    db
      .from('league_updates')
      .select('id, subject, created_at', { count: 'exact' })
      .eq('league_id', v.league.id)
      .order('created_at', { ascending: false })
      .limit(3),
  ])
  const messages = ok(sent, 'messages') ?? [],
    mail = messages.length
      ? (ok(
          await db
            .from('update_emails')
            .select('update_id, entry_id, sent_at')
            .in(
              'update_id',
              messages.map((m) => m.id),
            ),
          'message emails',
        ) ?? [])
      : [],
    done = new Set(mail.filter((m) => m.sent_at).map((m) => m.update_id + m.entry_id))
  const teams = ok(pay, 'payments') ?? [],
    people = teams.filter((e) => e.user_id)
  return {
    invite: v.league.invite_code,
    log: ok(log, 'log') ?? [],
    sent: sent.count ?? 0,
    canMessage: v.viewer ? await mayCreate(v.viewer) : true,
    messages: messages.map((m) => ({
      ...m,
      emailed: mail.filter((e) => e.update_id === m.id && e.sent_at).length,
      waiting: people.filter((e) => e.recap_emails && e.created_at <= m.created_at && !done.has(m.id + e.id)).length,
    })),
    reach: { on: people.filter((e) => e.recap_emails).length, off: people.filter((e) => !e.recap_emails).length },
    payments: teams.map((e) => ({
      id: e.id,
      paid_at: e.paid_at,
      paid_via: e.paid_via,
      paid_note: e.paid_note,
      claimed_at: e.claimed_at,
      claimed_via: e.claimed_via,
    })),
  }
}
/** Raw stat lines behind a score. Player stats are public; which team owns the player is checked by the caller. */
export async function getStatLines(year: number, ids: string[]) {
  return ids.length
    ? (ok(
        await serviceClient()
          .from('player_stats')
          .select('round, player_id, stats, points, appeared')
          .eq('year', year)
          .in('player_id', ids),
        'stat lines',
      ) ?? [])
    : []
}
export async function getAdjustments(entryId: string) {
  return (
    ok(
      await serviceClient()
        .from('score_adjustments')
        .select('id, round, points, reason')
        .eq('entry_id', entryId)
        .order('created_at'),
      'adjustments',
    ) ?? []
  )
}
/** What every player scored across a finished postseason. Used only by the practice builder. */
export async function getRoundTotals(year: number) {
  const db = serviceClient(),
    out = new Map<string, number>()
  for (const s of await readAll(
    (a, b) =>
      db
        .from('player_stats')
        .select('player_id, points')
        .eq('year', year)
        .order('player_id')
        .order('round')
        .range(a, b),
    'totals',
  ))
    out.set(s.player_id, (out.get(s.player_id) ?? 0) + s.points)
  return out
}
