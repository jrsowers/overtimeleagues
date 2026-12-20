import Link from 'next/link'
import { Notice } from '@/components/ui/page'
import type { LeagueView } from '@/lib/data/access'
import { fmtDateTime, money } from '@/lib/format'

export const kickoffText = (first: string | null, set: string | null) =>
  first && set ? `kickoff, ${fmtDateTime(first)}` : 'the first Wild Card kickoff'

/** Follows an unpaid team around until the money is recorded. Nothing to say to anyone else. */
export function PaymentNotice({ slug, v }: { slug: string; v: LeagueView }) {
  if (!v.mine || v.mine.paid || !v.league.entry_fee_cents) return null
  const fee = money(v.league.entry_fee_cents),
    by = kickoffText(v.season.first_kickoff, v.season.teams_set_at)
  if (v.paymentsClosed)
    return (
      <Notice tone="error">
        <strong>Your team isn’t eligible.</strong> Your {fee} entry fee wasn’t recorded before kickoff, so your roster
        doesn’t score. If you did pay in time, talk to your League Manager.
      </Notice>
    )
  const link = (text: string) => (
    <Link className="tap-target inline-flex items-center font-semibold underline" href={`/l/${slug}/pay`}>
      {text}
    </Link>
  )
  return v.mine.claimed_at ? (
    <Notice tone="warn">
      <strong>Your payment isn’t confirmed yet.</strong> You said you paid, and your League Manager still has to record
      it. If that doesn’t happen before {by}, your roster won’t count. {link('Payment details')}
    </Notice>
  ) : (
    <Notice tone="error">
      <strong>You haven’t paid, so your roster won’t count yet.</strong> Your {fee} has to be paid and recorded before{' '}
      {by}. {link(`Pay ${fee}`)}
    </Notice>
  )
}
