/**
 * Emails each new recap to everyone in its league, once. Safe to run as often as
 * you like: the database hands out each person one time (claim_recap_emails).
 */
import { readBody } from '@/lib/recap/blocks'
import { inBatches, ok, readAll, type Db } from '@/lib/sync/run'
import { recapEmail } from './recap-email'
import { sendEmail } from './resend'

const HOUR = 3_600_000,
  /** Leaves time for a hand-written recap to replace the automatic one. */ HOLD_MS = 3 * HOUR,
  /** Nobody wants last week's news, or a surprise when email is switched on mid-season. */ STALE_MS = 72 * HOUR,
  /** Resend allows ten a second, and sign-in emails need some of that. */ AT_ONCE = 4,
  PACE_MS = 800

/** Between 8 in the morning and 9 at night, Eastern. */
export function civilHour(now: Date) {
  const h = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(now),
  )
  return h >= 8 && h < 21
}
export function emailDue(r: { source: string; published_at: string }, now: Date) {
  const age = now.getTime() - new Date(r.published_at).getTime()
  return civilHour(now) && age < STALE_MS && (r.source === 'written' || age >= HOLD_MS)
}

export async function sendRecapEmails(db: Db, now = new Date(), send = sendEmail, pace = PACE_MS) {
  const site = process.env.NEXT_PUBLIC_APP_URL
  if (!process.env.RESEND_API_KEY || !site || !civilHour(now)) return 0
  const years = (ok(await db.from('seasons').select('year').eq('is_replay', false), 'seasons') ?? []).map(
      (s) => s.year,
    ),
    leagues = await readAll(
      (a, b) => db.from('leagues').select('id, slug, name').in('year', years).order('id').range(a, b),
      'leagues',
    )
  if (!leagues.length) return 0
  const ids = leagues.map((l) => l.id),
    recaps = await inBatches(
      ids,
      async (some) => ok(await db.from('recaps').select('*').in('league_id', some), 'recaps') ?? [],
    )
  let sent = 0
  for (const r of recaps.filter((x) => emailDue(x, now))) {
    const league = leagues.find((l) => l.id === r.league_id)!,
      recap = { ...r, body: readBody(r.body) },
      people = ok(await db.rpc('claim_recap_emails', { p_recap: r.id }), 'claim') as unknown as
        { entry_id: string; token: string; email: string }[] | null
    if (!people?.length) continue
    let stopped = ''
    for (let i = 0; i < people.length && !stopped; i += AT_ONCE) {
      if (i) await new Promise((done) => setTimeout(done, pace))
      await Promise.all(
        people.slice(i, i + AT_ONCE).map(async (p) => {
          const res = await send(
            p.email,
            recapEmail({ site, league, recap, token: p.token }),
            `recap/${r.id}/${p.entry_id}`,
          )
          if (!res.ok && res.stop) stopped = res.error
          else
            ok(
              await db
                .from('recap_emails')
                .update(res.ok ? { sent_at: new Date().toISOString(), provider_id: res.id } : { error: res.error })
                .eq('recap_id', r.id)
                .eq('entry_id', p.entry_id),
              'mark',
            )
          if (res.ok) sent++
        }),
      )
    }
    if (stopped) {
      // Out of quota or turned away: put everyone who was not reached back in line for the next run.
      const ids = people.map((p) => p.entry_id)
      ok(await db.from('recap_emails').delete().eq('recap_id', r.id).is('sent_at', null).in('entry_id', ids), 'release')
      console.error('recap emails paused:', stopped)
      break
    }
  }
  return sent
}
