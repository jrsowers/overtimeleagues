import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { serviceClient } from '@/lib/supabase/server'
import { decideSync } from '@/lib/sync/cadence'
import { ok, runSync } from '@/lib/sync/run'
import { civilHour, sendRecapEmails } from '@/lib/email/send-recaps'
import { sendUpdateEmails } from '@/lib/email/send-updates'
import { publishRecaps } from '@/lib/recap/publish'
import type { GameRow } from '@/lib/season/status'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Called by pg_cron every minute. Most calls find nothing due and return at once. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET,
    given = Buffer.from(request.headers.get('authorization') ?? ''),
    want = Buffer.from(`Bearer ${secret}`)
  if (!secret || given.length !== want.length || !timingSafeEqual(given, want))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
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
    )
  if (!season) return NextResponse.json({ action: 'IDLE', reason: 'no active season' })
  // Failed runs count too, or a provider outage would be retried every minute.
  const last = async (kind: string) =>
    ok(
      await db
        .from('sync_runs')
        .select('finished_at')
        .eq('kind', kind)
        .order('finished_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      kind,
    )?.finished_at
  const [games, live, routine] = await Promise.all([
    db.from('games').select('state, kickoff, final_at').eq('year', season.year),
    last('live'),
    last('routine'),
  ])
  const d = decideSync({
    now: new Date(),
    games: (ok(games, 'games') ?? []) as GameRow[],
    lastLive: live ? new Date(live) : null,
    lastRoutine: routine ? new Date(routine) : null,
  })
  if (d.action === 'IDLE') return NextResponse.json(d)
  const result = await runSync(db, season.year, d.action === 'LIVE' ? 'live' : 'routine')
  const recaps =
    d.action === 'ROUTINE'
      ? await publishRecaps(db).catch((e) => {
          console.error('recaps:', e)
          return null
        })
      : null
  const emails =
    d.action === 'ROUTINE'
      ? await sendRecapEmails(db).catch((e) => {
          console.error('recap emails:', e)
          return null
        })
      : null
  // Anyone a League Manager's message has not reached yet, because the day's emails ran out.
  const messages =
    d.action === 'ROUTINE' && civilHour(new Date())
      ? await sendUpdateEmails(db).catch((e) => {
          console.error('league messages:', e)
          return null
        })
      : null
  if (!result.ok) console.error('sync errors:', JSON.stringify(result.detail))
  return NextResponse.json({ ...d, ...result, recaps, emails, messages }, { status: result.ok ? 200 : 500 })
}
