import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { joinLeague } from '@/app/actions'
import { RulesContent } from '@/components/league/rules-content'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice, PlainShell } from '@/components/ui/page'
import { getInvite, getMyLeagues, getViewer } from '@/lib/data/access'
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
        <p className="mt-3 text-[15px] text-muted">Ask your commissioner for a new invite link.</p>
      </PlainShell>
    )
  if (viewer && (await getMyLeagues(viewer)).some((l) => l.slug === league.slug && l.team))
    redirect(`/l/${league.slug}`)
  return (
    <PlainShell narrow={false}>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="eyebrow">You’re invited to</div>
          <h1 className="display mt-1.5 break-words text-[44px]">{league.name}</h1>
          <dl className="mt-5 space-y-2 text-[15px]">
            {[
              ['Season', `${league.year} NFL playoffs`],
              ['Teams so far', String(league.teams)],
              ['Entry fee', league.entry_fee_cents ? money(league.entry_fee_cents) : 'Free'],
              ['Rosters lock', league.lockAt ? fmtDateTime(league.lockAt) : 'One hour before the first Wild Card game'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 border-b border-border pb-2">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {league.entry_fee_cents > 0 && league.payment_note && (
            <p className="mt-4 whitespace-pre-wrap text-[14.5px]">
              <strong>How to pay:</strong> {league.payment_note}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-surface p-5">
          {league.closed ? (
            <Notice tone="warn">Rosters are locked, so this league is closed to new teams.</Notice>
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
              <Field
                label="Your name"
                name="name"
                required
                maxLength={40}
                autoComplete="name"
                defaultValue={viewer.name ?? ''}
                hint="Other teams in the league will see this."
              />
              <Field label="Team name" name="team" required maxLength={40} />
            </ActionForm>
          )}
        </div>
      </div>
      <div className="mt-12">
        <RulesContent />
      </div>
    </PlainShell>
  )
}
