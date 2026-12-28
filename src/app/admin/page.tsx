import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { decideRequest, setHandRecaps } from '@/app/actions'
import { ActionForm, Submit } from '@/components/ui/form'
import { PlainShell } from '@/components/ui/page'
import { SectionHeader, Tag } from '@/components/ui/primitives'
import { getAdminData } from '@/lib/data/admin'
import { fmtDate, money } from '@/lib/format'
import { MAX_RUN } from '@/lib/limits'
export const metadata: Metadata = { title: 'Super Admin', robots: { index: false } }

type Request = Awaited<ReturnType<typeof getAdminData>>['requests'][number]
const UPDATES = { auto: 'Automatic updates only', manual: 'Manual updates only', both: 'Both kinds of updates' }

export default async function Page() {
  const { year, requests, leagues, signups } = await getAdminData(),
    of = (status: string) => requests.filter((r) => r.status === status),
    waiting = of('pending'),
    runs = (email: string) => leagues.filter((l) => l.manager_email?.toLowerCase() === email).length
  return (
    <PlainShell
      narrow={false}
      action={
        <Link href="/" className="tap-target inline-flex items-center px-2 text-[14px] text-rail-text/80">
          My leagues
        </Link>
      }
    >
      <h1 className="display mb-8 text-[44px]">Super Admin</h1>
      <div className="space-y-12">
        <section>
          <SectionHeader title={`Waiting for you (${waiting.length})`} />
          {!waiting.length && <p className="text-[15px] text-muted">No requests to review.</p>}
          <ul className="grid gap-4 md:grid-cols-2">
            {waiting.map((r) => (
              <li key={r.email} className="flex flex-col rounded-lg border border-border bg-surface p-5">
                <Details r={r} />
                <div className="mt-5 flex flex-wrap items-start gap-3">
                  <Decide email={r.email} status="approved" label="Approve" />
                  <Decide email={r.email} status="declined" label="Decline" />
                </div>
              </li>
            ))}
          </ul>
          {waiting.length > 0 && (
            <p className="mt-3 text-[13px] text-muted">
              Approving emails them a link to set up their league. Declining sends nothing.
            </p>
          )}
        </section>

        <section>
          <SectionHeader
            title={`Leagues${year ? ` for the ${year} playoffs` : ''}`}
            action={<span className="text-[14px] text-muted">{leagues.length} total</span>}
          />
          {!leagues.length && <p className="text-[15px] text-muted">Nobody has started one yet.</p>}
          <ul>
            {leagues.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border py-3.5">
                <div className="min-w-0 flex-1 basis-64">
                  <Link
                    href={`/l/${l.slug}`}
                    className="tap-target inline-flex items-center break-words text-[17px] font-semibold text-brand underline"
                  >
                    {l.name}
                  </Link>
                  <div className="break-words text-[14px] text-muted">
                    {[l.manager, l.manager_email].filter(Boolean).join(', ') || 'No League Manager'}
                  </div>
                </div>
                <div className="basis-56 text-[14px] leading-relaxed">
                  {l.teams} {l.teams === 1 ? 'team' : 'teams'}, {l.rosters} {l.rosters === 1 ? 'roster' : 'rosters'} in
                  <div className="text-muted">
                    {l.entry_fee_cents ? `${money(l.entry_fee_cents)} to enter` : 'Free'}. {UPDATES[l.updates]}.
                  </div>
                </div>
                {l.updates !== 'manual' && (
                  <form action={setHandRecaps} className="flex items-center gap-3">
                    <input type="hidden" name="league" value={l.id} />
                    <input type="hidden" name="on" value={l.hand_recaps ? 'no' : 'yes'} />
                    <Tag tone={l.hand_recaps ? 'live' : 'neutral'}>
                      {l.hand_recaps ? 'Claude writes recaps' : 'Template recaps'}
                    </Tag>
                    <Submit className="btn btn-quiet">{l.hand_recaps ? 'Use templates' : 'Use Claude'}</Submit>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionHeader title={`Approved to run leagues (${of('approved').length})`} />
          <ul>
            {of('approved').map((r) => (
              <li key={r.email} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border py-3.5">
                <details className="min-w-0 flex-1 basis-64">
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 font-semibold">
                    <span className="min-w-0 break-words">{r.name}</span>
                    <span className="text-[14px] font-normal text-muted">
                      {runs(r.email)} of {MAX_RUN} leagues
                    </span>
                    {!r.notified_at && <Tag tone="warn">Email didn’t send</Tag>}
                  </summary>
                  <div className="pb-2 pt-1">
                    <Details r={r} bare />
                  </div>
                </details>
                <Decide email={r.email} status="declined" label="Remove approval" />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">
            If an approval email didn’t send, let them know yourself. Removing approval stops new leagues and group
            messages. The leagues they already run carry on. You can always create leagues without a request.
          </p>
        </section>

        {of('declined').length > 0 && (
          <section>
            <SectionHeader title={`Declined or removed (${of('declined').length})`} />
            <ul>
              {of('declined').map((r) => (
                <li key={r.email} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border py-3.5">
                  <div className="min-w-0 flex-1 basis-64 break-words">
                    <span className="font-semibold">{r.name}</span>{' '}
                    <span className="break-all text-[14px] text-muted">{r.email}</span>
                  </div>
                  <Decide email={r.email} status="approved" label="Approve" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <SectionHeader title="Homepage email list" />
          <p className="mb-4 text-[15px]">
            {signups} {signups === 1 ? 'person has' : 'people have'} asked to hear when leagues open.
          </p>
          {signups > 0 && (
            // A plain link: this downloads a file, so there is no page to move to.
            <a href="/admin/signups" className="btn">
              Download the list
            </a>
          )}
        </section>
      </div>
    </PlainShell>
  )
}
function Decide({ email, status, label }: { email: string; status: 'approved' | 'declined'; label: string }) {
  return (
    <ActionForm action={decideRequest} submit={label} quiet={status === 'declined'} className="space-y-3">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="status" value={status} />
    </ActionForm>
  )
}
/** Typed by strangers, so the link shows its whole address and opens in a tab that knows nothing about this one. */
function Details({ r, bare }: { r: Request; bare?: boolean }) {
  return (
    <div className="flex-1 text-[15px] leading-relaxed">
      {!bare && <h3 className="break-words text-[18px] font-semibold">{r.name}</h3>}
      <div className="break-all">{r.email}</div>
      <a
        href={r.link}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="tap-target inline-flex items-center gap-1.5 break-all text-brand underline"
      >
        {r.link}
        <ExternalLink size={15} aria-hidden className="shrink-0" />
      </a>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <Tag>{r.teams} teams</Tag>
        <Tag tone={r.paid ? 'warn' : 'neutral'}>{r.paid ? 'Paid league' : 'Free league'}</Tag>
        <Tag>Asked {fmtDate(r.created_at)}</Tag>
        {!r.signed_in && <Tag>Email not confirmed yet</Tag>}
      </div>
      {r.note && <p className="mt-3 whitespace-pre-wrap break-words text-[14.5px]">{r.note}</p>}
    </div>
  )
}
