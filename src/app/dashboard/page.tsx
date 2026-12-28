import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { signOut } from '@/app/actions'
import { SeedsNotice } from '@/components/league/seeds-notice'
import { Submit } from '@/components/ui/form'
import { PlainShell } from '@/components/ui/page'
import { Card, EmptyState, Tag } from '@/components/ui/primitives'
import { getMyLeagues, getOpenSeason, mayCreate, requireViewer } from '@/lib/data/access'
import { FEEDBACK_HREF, TEAM_EMAIL } from '@/content/contact'
import { DEMO_HREF } from '@/lib/demo'
export const metadata: Metadata = { title: 'My leagues' }

export default async function Page() {
  const viewer = await requireViewer('/dashboard')
  const [leagues, approved, season] = await Promise.all([getMyLeagues(viewer), mayCreate(viewer), getOpenSeason()]),
    waiting = season !== null && !(season.teams_set_at && season.first_kickoff)
  return (
    <PlainShell
      narrow={false}
      action={
        <form action={signOut}>
          <Submit className="tap-target px-2 text-[14px] text-rail-text/80 hover:text-rail-text">Sign out</Submit>
        </form>
      }
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h1 className="display text-[44px]">My leagues</h1>
        <div className="flex flex-wrap gap-3">
          {viewer.isSuperAdmin && (
            <Link className="btn btn-quiet" href="/admin">
              Super Admin
            </Link>
          )}
          <Link className="btn" href="/start">
            {approved ? 'Create a league' : 'Request to start a league'}
          </Link>
        </div>
      </div>
      {waiting && (
        <div className="mb-6">
          <SeedsNotice />
        </div>
      )}
      {leagues.length === 0 ? (
        <Card flush>
          <EmptyState
            title="You’re not in a league yet."
            hint={`Open the invite link your League Manager sent you, or ${approved ? 'create a league' : 'request to start one'} of your own.`}
          />
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {leagues.map((l) => (
            <li key={l.slug}>
              <Link
                href={`/l/${l.slug}`}
                className="flex h-full items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4 hover:border-border-strong"
              >
                <div className="min-w-0">
                  <div className="display break-words text-2xl">{l.name}</div>
                  <div className="mt-1.5 text-[14px] text-muted">{l.team ?? 'You run this league'}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Tag>{l.year} playoffs</Tag>
                    {l.runs && <Tag tone="brand">League Manager</Tag>}
                    {l.final ? (
                      <Tag>Final</Tag>
                    ) : (
                      l.team &&
                      !(waiting && l.year === season.year) &&
                      (l.submitted ? <Tag tone="live">Roster in</Tag> : <Tag tone="warn">No roster yet</Tag>)
                    )}
                  </div>
                </div>
                <ArrowRight size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!waiting && (
        <p className="mt-8 text-[14.5px] text-muted">
          Want to look around first?{' '}
          <a className="tap-target inline-flex items-center text-brand underline" href={DEMO_HREF}>
            Try the roster builder with last year’s teams
          </a>
        </p>
      )}
      <p className="mt-8 text-[14.5px] text-muted">
        Have feedback or an idea? Send it to{' '}
        <a className="tap-target inline-flex items-center text-brand underline" href={FEEDBACK_HREF}>
          {TEAM_EMAIL}
        </a>
      </p>
    </PlainShell>
  )
}
