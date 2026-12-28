/** Emails League Managers' messages: at once when one is written, and again from the sync for anyone still owed one. */
import { ok, type Db } from '@/lib/sync/run'
import { deliver, PACE_MS, type Person } from './deliver'
import { updateEmail } from './note-email'
import { sendEmail } from './resend'

/**
 * Group messages may use this many of the day's emails, across every league. The
 * free Resend plan sends 100 a day and sign-in emails come out of the same 100.
 * Raise it after upgrading Resend. People past the limit are emailed the next day.
 */
export const DAILY_MESSAGE_EMAILS = 60
type Claim = Person & { update_id: string }

/** Takes the people to email now, in one step the database keeps under the daily limit. */
export async function claimUpdateEmails(db: Db, only?: string) {
  if (!process.env.RESEND_API_KEY || !process.env.NEXT_PUBLIC_APP_URL) return []
  return (ok(
    await db.rpc('claim_update_emails', { p_cap: DAILY_MESSAGE_EMAILS, ...(only ? { p_only: only } : {}) }),
    'claim',
  ) ?? []) as unknown as Claim[]
}
export async function sendUpdateEmails(db: Db, claimed?: Claim[], send = sendEmail, pace = PACE_MS) {
  const people = claimed ?? (await claimUpdateEmails(db)),
    ids = [...new Set(people.map((p) => p.update_id))]
  if (!people.length) return 0
  const updates =
      ok(await db.from('league_updates').select('*, leagues(slug, name, commissioner_id)').in('id', ids), 'updates') ??
      [],
    at = new Map(updates.map((u) => [u.id, u])),
    { sent, stopped } = await deliver(
      // A league deleted since the claim takes its messages with it.
      people.filter((p) => at.has(p.update_id)),
      {
        compose: (p) => {
          const u = at.get(p.update_id)!
          return updateEmail({
            site: process.env.NEXT_PUBLIC_APP_URL!,
            league: u.leagues,
            update: u,
            fromManager: u.author_id === u.leagues.commissioner_id,
            token: p.token,
          })
        },
        key: (p) => `update/${p.update_id}/${p.entry_id}`,
        mark: async (p, change) =>
          ok(
            await db.from('update_emails').update(change).eq('update_id', p.update_id).eq('entry_id', p.entry_id),
            'mark',
          ),
        release: async (entries) => {
          for (const id of ids)
            ok(
              await db.from('update_emails').delete().eq('update_id', id).is('sent_at', null).in('entry_id', entries),
              'release',
            )
        },
        send,
        pace,
      },
    )
  if (stopped) console.error('league messages paused:', stopped)
  return sent
}
