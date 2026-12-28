/** Works through a list of people the database has already handed out, a few at a time. */
import type { Mail } from './recap-email'
import type { sendEmail, SendResult } from './resend'

export interface Person {
  entry_id: string
  token: string
  email: string
}
/** Resend allows ten a second, and sign-in emails need some of that. */
const AT_ONCE = 4
export const PACE_MS = 800

export async function deliver<P extends Person>(
  people: P[],
  o: {
    compose: (p: P) => Mail
    key: (p: P) => string
    mark: (p: P, change: { sent_at: string; provider_id: string | null } | { error: string }) => Promise<unknown>
    /** Puts everyone who was not reached back in line for the next run. */ release: (ids: string[]) => Promise<unknown>
    send: typeof sendEmail
    pace: number
  },
) {
  let sent = 0,
    stopped = ''
  for (let i = 0; i < people.length && !stopped; i += AT_ONCE) {
    if (i) await new Promise((done) => setTimeout(done, o.pace))
    await Promise.all(
      people.slice(i, i + AT_ONCE).map(async (p) => {
        const res: SendResult = await o.send(p.email, o.compose(p), o.key(p))
        if (!res.ok && res.stop) stopped = res.error
        else await o.mark(p, res.ok ? { sent_at: new Date().toISOString(), provider_id: res.id } : { error: res.error })
        if (res.ok) sent++
      }),
    )
  }
  if (stopped) await o.release(people.map((p) => p.entry_id))
  return { sent, stopped }
}
