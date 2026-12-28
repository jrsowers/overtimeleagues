import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { RequestForm } from '@/components/league/request-form'
import { Notice, PlainShell } from '@/components/ui/page'
import { getMyRequest, getOpenSeason, getViewer, mayCreate } from '@/lib/data/access'
export const metadata: Metadata = {
  title: 'Request to start a league',
  description: 'Run your own NFL postseason fantasy league.',
}
export default async function Page() {
  const viewer = await getViewer()
  if (viewer && (await mayCreate(viewer))) redirect('/leagues/new')
  const season = await getOpenSeason(),
    waiting = viewer ? (await getMyRequest(viewer)) === 'pending' : false
  return (
    <PlainShell>
      <h1 className="display mb-3 text-[44px]">Request to start an Overtime League</h1>
      {!season ? (
        <Notice tone="warn">The playoffs have started, so new leagues are closed until next season.</Notice>
      ) : waiting ? (
        <>
          <Notice>
            <strong>Your request is in.</strong> We’ll email {viewer!.email} when it’s approved, with a link to set up
            your league.
          </Notice>
          <details className="mt-6">
            <summary className="flex min-h-11 cursor-pointer items-center text-[15px] text-brand underline">
              Send it again with different details
            </summary>
            <div className="pt-4">
              <RequestForm name={viewer!.name ?? ''} email={viewer!.email} />
            </div>
          </details>
        </>
      ) : (
        <>
          <p className="mb-6 text-[15px] leading-relaxed text-muted">
            Tell us a little about you and your league. A real person reads every request. Once you’re approved, you can
            run up to five leagues this postseason.
          </p>
          <RequestForm name={viewer?.name ?? ''} email={viewer?.email || null} />
          {!viewer && (
            <p className="mt-8 text-[14.5px] text-muted">
              Already approved?{' '}
              <Link
                className="tap-target inline-flex items-center text-brand underline"
                href="/login?next=/leagues/new"
              >
                Sign in
              </Link>
            </p>
          )}
        </>
      )}
    </PlainShell>
  )
}
