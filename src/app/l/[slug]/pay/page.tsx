import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { renderSVG } from 'uqr'
import { claimPayment } from '@/app/actions'
import { Countdown } from '@/components/league/countdown'
import { CopyValue } from '@/components/payments/copy-value'
import { kickoffText } from '@/components/payments/payment-notice'
import { ActionForm } from '@/components/ui/form'
import { Notice, PageHeader } from '@/components/ui/page'
import { SectionHeader } from '@/components/ui/primitives'
import { getLeague } from '@/lib/data/access'
import { fmtDateTime, money } from '@/lib/format'
import { methodNames, methodOf, paidWith, readMethods, type PaymentMethod } from '@/lib/payments/methods'
export const metadata: Metadata = { title: 'Pay your entry fee', referrer: 'no-referrer' }

/** What the demo shows. Its buttons do nothing: there is nobody to pay. */
const SAMPLE: PaymentMethod[] = [
  { type: 'paypal', value: 'leaguemanager' },
  { type: 'venmo', value: 'league-manager' },
  { type: 'zelle', value: 'manager@example.com' },
  { type: 'cashapp', value: 'leaguemanager' },
]

export default async function Page({ params }: PageProps<'/l/[slug]/pay'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    // Owners without a team, and visitors to the demo, see the page with its buttons off.
    demo = !v.mine && (v.previewSettings || v.isCommissioner)
  if (!v.mine && !demo) notFound()
  if (!v.league.entry_fee_cents) redirect(`/l/${slug}`)
  const cents = v.league.entry_fee_cents,
    fee = money(cents),
    by = demo ? 'kickoff' : kickoffText(v.season.first_kickoff, v.season.teams_set_at),
    methods = v.previewSettings ? SAMPLE : readMethods(v.league.payment_methods),
    note = `League Dues for ${v.league.name}. Team Name: ${v.mine?.team_name ?? 'Your team'}`,
    paid = !demo && v.mine!.paid,
    late = !demo && v.paymentsClosed && !paid
  return (
    <>
      <PageHeader
        eyebrow={v.mine?.team_name ?? 'Preview'}
        title={paid ? 'You’re paid up' : `Pay your ${fee} entry`}
        aside={
          !paid && !late && !demo && v.season.first_kickoff && v.season.teams_set_at ? (
            <div>
              <div className="eyebrow mb-2">Payment due in</div>
              <Countdown to={v.season.first_kickoff} />
            </div>
          ) : undefined
        }
      >
        {paid
          ? `Your League Manager recorded your ${fee}${v.mine!.paid_at ? ` on ${fmtDateTime(v.mine!.paid_at)}` : ''}.`
          : 'You pay your League Manager, not this site. Overtime Leagues never holds or handles the money.'}
      </PageHeader>
      <div className="max-w-3xl space-y-8">
        {demo && (
          <Notice>
            This is a preview{v.previewSettings ? ' with made-up accounts' : ' of what your players see'}, so the
            buttons don’t go anywhere.
          </Notice>
        )}
        {paid ? (
          <Link href={`/l/${slug}/roster`} className="btn">
            Go to your roster
          </Link>
        ) : late ? (
          <Notice tone="error">
            <strong>Your team isn’t eligible.</strong> Your payment wasn’t recorded before kickoff. If you did pay in
            time, talk to your League Manager.
          </Notice>
        ) : (
          <>
            <div className="rounded-lg border-2 border-loss bg-loss-soft px-4 py-3.5">
              <p className="display text-[22px] leading-tight sm:text-2xl">No payment, no points.</p>
              <p className="mt-1.5 text-[15px] leading-relaxed">
                <strong>Your team isn’t eligible to play until you pay your {fee} entry fee</strong>
                {methods.length > 0 && ` by ${methodNames(methods)}`}. Your League Manager has to record it before {by}.
                If that doesn’t happen, your roster won’t score, even if you’ve submitted it.
              </p>
            </div>
            <section>
              <SectionHeader title="1. Send your payment" />
              {methods.length ? (
                <ul className="space-y-3">
                  {methods.map((m) => (
                    <Method key={m.type} m={m} cents={cents} note={note} demo={demo} />
                  ))}
                </ul>
              ) : (
                <Notice tone="warn">
                  Your League Manager hasn’t added payment details yet. Ask them how they’d like to be paid.
                </Notice>
              )}
              {v.league.payment_note && (
                <p className="mt-4 whitespace-pre-wrap break-words text-[15px]">
                  <strong>From your League Manager:</strong> {v.league.payment_note}
                </p>
              )}
            </section>
            <section>
              <SectionHeader title="2. Tell your League Manager" />
              {!demo && v.mine!.claimed_at ? (
                <Notice tone="warn">
                  <strong>Waiting on your League Manager.</strong> You said you paid by {v.mine!.claimed_via} on{' '}
                  {fmtDateTime(v.mine!.claimed_at)}. Your team becomes eligible when they record it.
                </Notice>
              ) : (
                <>
                  <p className="mb-3 text-[14.5px] text-muted">
                    This lets them know to look for it. Your team isn’t eligible until they record the payment.
                  </p>
                  <fieldset disabled={demo} className="max-w-sm">
                    <ActionForm action={claimPayment} submit="I’ve paid">
                      <input type="hidden" name="slug" value={slug} />
                      <label className="block text-[14px] font-semibold">
                        How did you pay?
                        <select name="via" className="field mt-1.5 font-normal">
                          {paidWith(methods).map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </label>
                    </ActionForm>
                  </fieldset>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </>
  )
}

function Method({ m, cents, note, demo }: { m: PaymentMethod; cents: number; note: string; demo: boolean }) {
  const t = methodOf(m.type)!,
    url = t.link?.(m.value, cents, note)
  return (
    <li className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4">
      <div className="min-w-0 flex-1">
        <h3 className="display text-2xl">{t.name}</h3>
        <p className="mt-1 break-words text-[15px] font-medium">{t.show(m.value)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {url &&
            (demo ? (
              <button type="button" className="btn" disabled>
                Pay {money(cents)} with {t.name}
              </button>
            ) : (
              <a className="btn" href={url} target="_blank" rel="noopener noreferrer">
                Pay {money(cents)} with {t.name} <ExternalLink size={15} aria-hidden />
              </a>
            ))}
          <CopyValue text={t.show(m.value)} what={`${t.name} details`} />
        </div>
        {!url && (
          <p className="mt-2.5 text-[13.5px] text-muted">
            Open {t.name} in your bank’s app, send {money(cents)} here and put your team name in the memo.
          </p>
        )}
      </div>
      {/* On a computer, finish on your phone by pointing its camera at this. */}
      {url && (
        <div className="hidden shrink-0 text-center md:block">
          <div
            className="size-28 rounded-md bg-white p-1.5 [&>svg]:size-full"
            role="img"
            aria-label={`QR code that opens ${t.name} on your phone`}
            dangerouslySetInnerHTML={{ __html: renderSVG(demo ? 'https://example.com' : url, { border: 0 }) }}
          />
          <p className="mt-1.5 text-[12px] text-muted">Scan to pay by phone</p>
        </div>
      )}
    </li>
  )
}
