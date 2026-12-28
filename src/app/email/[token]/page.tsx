import type { Metadata } from 'next'
import Link from 'next/link'
import { RecapEmailSwitch } from '@/components/league/recap-email-switch'
import { Notice, PlainShell } from '@/components/ui/page'
import { getRecapEmails } from '@/lib/data/recap-emails'
export const metadata: Metadata = { title: 'League emails', referrer: 'no-referrer', robots: { index: false } }

/** Opening this changes nothing. Mail scanners open every link they see, and would opt people out. */
export default async function Page({ params }: PageProps<'/email/[token]'>) {
  const { token } = await params,
    e = await getRecapEmails(token)
  return (
    <PlainShell>
      <h1 className="display mb-4 text-[44px]">League emails</h1>
      {e ? (
        <>
          <p className="mb-5 break-words text-[15px] text-muted">
            For {e.team_name} in {e.leagues.name}.
          </p>
          <RecapEmailSwitch token={token} on={e.recap_emails} />
          <p className="mt-6 text-[14px]">
            <Link
              href={`/l/${e.leagues.slug}/recaps`}
              className="tap-target inline-flex items-center text-brand underline"
            >
              Read the league’s updates
            </Link>
          </p>
        </>
      ) : (
        <Notice tone="error">This link is incomplete or no longer works. Open it from your latest league email.</Notice>
      )}
    </PlainShell>
  )
}
