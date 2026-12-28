import type { Metadata } from 'next'
import Link from 'next/link'
import { reviewRequest } from '@/app/actions'
import { RequestDetails } from '@/components/league/request-details'
import { ActionForm } from '@/components/ui/form'
import { Notice, PlainShell } from '@/components/ui/page'
import { getRequestByToken } from '@/lib/data/requests'
export const metadata: Metadata = { title: 'League request', referrer: 'no-referrer', robots: { index: false } }

/** Opened from the Super Admin's email. Opening it decides nothing, because mail scanners open every link they see. */
export default async function Page({ params, searchParams }: PageProps<'/request/[token]'>) {
  const { token } = await params,
    deny = (await searchParams).do === 'deny',
    r = await getRequestByToken(token),
    verb = deny ? 'Deny' : 'Approve'
  return (
    <PlainShell>
      {!r ? (
        <>
          <h1 className="display mb-4 text-[44px]">League request</h1>
          <Notice tone="error">
            This link no longer works. If they changed their request, use the links in the newest email.
          </Notice>
        </>
      ) : r.status !== 'pending' ? (
        <>
          <h1 className="display mb-4 text-[44px]">{r.status === 'approved' ? 'Approved' : 'Denied'}</h1>
          <Notice tone={r.email_failed ? 'warn' : 'good'}>
            {r.status === 'approved' ? `${r.name} can start a league.` : `${r.name} can’t start a league.`}{' '}
            {r.email_failed && `The email to ${r.email} didn’t send, so let them know yourself.`}
          </Notice>
          <p className="mt-5 text-[14.5px] text-muted">
            Changed your mind?{' '}
            <Link href="/admin" className="tap-target inline-flex items-center text-brand underline">
              Go to the Super Admin page
            </Link>
          </p>
        </>
      ) : (
        <>
          <h1 className="display mb-5 text-[44px]">{verb} this request?</h1>
          <div className="mb-5 rounded-lg border border-border bg-surface p-5">
            <RequestDetails r={r} />
          </div>
          <ActionForm action={reviewRequest} submit={`${verb} Request`} key={verb}>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="status" value={deny ? 'declined' : 'approved'} />
          </ActionForm>
          <p className="mt-5 text-[14.5px] text-muted">
            We’ll email {r.name} your answer.{' '}
            <Link
              href={`/request/${token}?do=${deny ? 'approve' : 'deny'}`}
              className="tap-target inline-flex items-center text-brand underline"
            >
              {deny ? 'Approve it instead' : 'Deny it instead'}
            </Link>
          </p>
        </>
      )}
    </PlainShell>
  )
}
