/** One email through Resend. Never throws: the caller decides what a failure means. */
import { HOST } from '@/content/host'
import type { RecapEmail } from './recap-email'

export const RECAP_SENDER = `${HOST.name} <recaps@overtimeleagues.com>`
export type SendResult =
  | { ok: true; id: string | null }
  /** `stop`: the account is out of emails or going too fast, so there is no point trying the next person yet. */
  | { ok: false; stop: boolean; error: string }

export async function sendEmail(
  to: string,
  mail: RecapEmail,
  /** Resend ignores a repeat of the same key for 24 hours, so a retry after a lost reply cannot send twice. */
  key: string,
): Promise<SendResult> {
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({ from: RECAP_SENDER, to: [to], ...mail }),
      signal: AbortSignal.timeout(10_000),
    })
    const body = (await r.json().catch(() => ({}))) as { id?: string; name?: string }
    if (r.ok) return { ok: true, id: body.id ?? null }
    // The first try did arrive, and the recap was edited since.
    if (r.status === 409 && body.name === 'invalid_idempotent_request') return { ok: true, id: null }
    return { ok: false, stop: [401, 403, 429].includes(r.status), error: `${r.status} ${body.name ?? ''}`.trim() }
  } catch (e) {
    return { ok: false, stop: false, error: e instanceof Error ? e.name : 'failed' }
  }
}
