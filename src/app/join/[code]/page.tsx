import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { joinLeague } from '@/app/actions'
import { RulesContent } from '@/components/league/rules-content'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice, PlainShell } from '@/components/ui/page'
import { kickoffText } from '@/components/payments/payment-notice'
import { methodNames, readMethods } from '@/lib/payments/methods'
import { getInvite, getMyLeagues, getViewer } from '@/lib/data/access'
import { CLOSED } from '@/lib/league-closed'
import { fmtDateTime, money } from '@/lib/format'
export const metadata: Metadata = { title: 'Join a league', referrer: 'no-referrer', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params,
    league = await getInvite(code),
    viewer = await getViewer()
  if (!league)
    return (
      <PlainShell>
        <h1 className="display text-[44px]">This link has expired</h1>
        <p className="mt-3 text-[15px] text-muted">Ask your League Manager for a new invite link.</p>
      </PlainShell>
    )
  if (viewer && (await getMyLeagues(viewer)).some((l) => l.slug === league.slug && l.team))
    redirect(`/l/${league.slug}`)
  const methods = readMethods(league.payment_methods),
    fee = money(league.entry_fee_cents)
  return (
    <PlainShell narrow={false}>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="eyebrow">You’re invited to</div>
          <h1 className="display mt-1.5 break-words text-[44px]">{league.name}</h1>
          <dl className="mt-5 space-y-2 text-[15px]">
            {[
              ['Season', `${league.year} NFL playoffs`],
              ['Teams so far', league.max_teams ? `${league.teams} of ${league.max_teams}` : String(league.teams)],
              ['Entry fee', league.entry_fee_cents ? money(league.entry_fee_cents) : 'Free'],
              ['Rosters lock', league.lockAt ? fmtDateTime(league.lockAt) : 'One hour before the first Wild Card game'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 border-b border-border pb-2">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {league.entry_fee_cents > 0 && (
            <div className="mt-5 rounded-lg border-2 border-loss bg-loss-soft px-4 py-3.5">
              <p className="display text-[24px] leading-tight">Pay {fee} or your team doesn’t play.</p>
              <p className="mt-1.5 text-[15px] leading-relaxed">
                <strong>Your team isn’t eligible until you pay the {fee} entry fee</strong>{' '}
                {methods.length
                  ? `using one of your League Manager’s payment methods: ${methodNames(methods)}.`
                  : 'to your League Manager. Ask them how they’d like to be paid.'}{' '}
                They have to record it before {kickoffText(league.season.first_kickoff, league.season.teams_set_at)}.
              </p>
              {methods.length > 0 && (
                <p className="mt-1.5 text-[14.5px] leading-relaxed">
                  You’ll get the payment details right after you join.
                </p>
              )}
            </div>
          )}
          {league.entry_fee_cents > 0 && league.payment_note && (
            <p className="mt-4 whitespace-pre-wrap text-[14.5px]">
              <strong>From your League Manager:</strong> {league.payment_note}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-surface p-5">
          {league.closed ? (
            <Notice tone="warn">{CLOSED[league.closed]}</Notice>
          ) : !viewer ? (
            <>
              <h2 className="text-[17px] font-semibold">First, sign in</h2>
              <p className="mb-4 mt-1 text-[14.5px] text-muted">
                We’ll email you a link and bring you right back here.
              </p>
              <Link className="btn w-full" href={`/login?next=${encodeURIComponent(`/join/${code}`)}`}>
                Continue with email
              </Link>
            </>
          ) : (
            <ActionForm action={joinLeague} submit="Join league">
              <input type="hidden" name="code" value={code} />
              <div className="text-[14px]">
                <div className="font-semibold">Your email</div>
                <div className="mt-1 break-all text-[15px]">{viewer.email}</div>
                <p className="mt-1 text-[13px] text-muted">
                  League updates go here. Your League Manager can email you through this site without seeing your
                  address, and you can turn those emails off.
                </p>
              </div>
              <Field
                label="Your full name"
                name="name"
                required
                maxLength={40}
                autoComplete="name"
                defaultValue={viewer.name ?? ''}
                hint="First and last. It shows under your team name on the leaderboard."
              />
              <Field label="Team name" name="team" required maxLength={40} />
              {league.entry_fee_cents > 0 && (
                <label className="flex cursor-pointer gap-3 text-[14.5px] leading-snug">
                  <input
                    type="checkbox"
                    name="agree"
                    required
                    className="mt-0.5 size-[22px] shrink-0 accent-[var(--brand)]"
                  />
                  <span>I understand my team isn’t eligible until I pay {fee} and my League Manager records it.</span>
                </label>
              )}
            </ActionForm>
          )}
        </div>
      </div>
      <div className="mt-12">
        <RulesContent split={league.prize_split} />
      </div>
    </PlainShell>
  )
}
