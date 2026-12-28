import type { Metadata } from 'next'
import Link from 'next/link'
import { LeagueForm } from '@/components/league/league-form'
import { Notice, PlainShell } from '@/components/ui/page'
import { getMyLeagues, getMyRequest, getOpenSeason, getViewer } from '@/lib/data/access'
import { HEARD, PAY_BY } from '@/lib/league-request'
import { AT_RUN_CAP, MAX_JOINED, MAX_RUN } from '@/lib/limits'
export const metadata: Metadata = {
  title: 'Request to create a league',
  description: 'Run your own NFL postseason fantasy league.',
}

const CHANGES =
  'You’ll be able to change any of this, and everything else about the league, until rosters lock an hour before the first Wild Card game kicks off.'

/** Everyone starts here. Someone already approved gets their league straight away. */
export default async function Page() {
  const viewer = await getViewer(),
    [season, request] = await Promise.all([getOpenSeason(), viewer && getMyRequest(viewer)]),
    approved = Boolean(viewer?.isSuperAdmin || request?.status === 'approved'),
    mine = viewer && season ? (await getMyLeagues(viewer)).filter((l) => l.year === season.year) : [],
    form = {
      name: viewer?.name ?? request?.name ?? '',
      email: viewer?.email || null,
      canPlay: mine.filter((l) => l.team).length < MAX_JOINED,
      heardChoices: HEARD,
      payChoices: PAY_BY,
      // Their own answers come back to them, unless they already became a league.
      saved: request && !request.set_up_at ? request : undefined,
    }
  return (
    <PlainShell>
      <h1 className="display mb-4 text-[clamp(36px,10vw,48px)] leading-[.98]">
        {approved ? 'Create An Overtime League' : 'Request To Create An Overtime League'}
      </h1>
      {!season ? (
        <Notice tone="warn">The playoffs have started, so new leagues are closed until next season.</Notice>
      ) : approved ? (
        mine.filter((l) => l.runs).length >= MAX_RUN ? (
          <Notice tone="warn">{AT_RUN_CAP}</Notice>
        ) : (
          <>
            <p className="mb-9 text-[15px] leading-relaxed text-muted">
              You’re approved, so this league is yours as soon as you create it. {CHANGES}
            </p>
            <LeagueForm approved {...form} />
          </>
        )
      ) : request?.status === 'pending' ? (
        <>
          <Notice>
            <strong>Your request is in.</strong> We’ll email {viewer!.email} once it’s been reviewed. If you’re
            approved, your league will be set up and waiting on your dashboard.
          </Notice>
          <details className="mt-6">
            <summary className="flex min-h-11 cursor-pointer items-center text-[15px] text-brand underline">
              Change my request
            </summary>
            <div className="pt-6">
              <LeagueForm {...form} />
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="mb-9 space-y-4 text-[15px] leading-relaxed text-muted">
            <p>
              Overtime Leagues is a new concept that’s still being tested, so we’re opening up access slowly. The
              60-second form below helps us make sure we’re only letting legitimate people start and manage leagues.
            </p>
            <p>If approved, you’ll be set up as the League Manager. {CHANGES}</p>
            {!viewer && (
              <p>
                Already approved?{' '}
                <Link className="tap-target inline-flex items-center text-brand underline" href="/login?next=/start">
                  Sign in to create another league
                </Link>
              </p>
            )}
          </div>
          <LeagueForm {...form} />
        </>
      )}
    </PlainShell>
  )
}
