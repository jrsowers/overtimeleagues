import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { SignupForm } from '@/components/signup-form'
import { Gridiron } from '@/components/ui/gridiron'
import { Card, EmptyState, Tag } from '@/components/ui/primitives'
import { PlainShell } from '@/components/ui/page'
import { Submit } from '@/components/ui/form'
import { getMyLeagues, getViewer, mayCreate } from '@/lib/data/access'
import { signOut } from './actions'

export default async function Home() {
  const viewer = await getViewer()
  if (!viewer) return <Landing />
  const [leagues, approved] = await Promise.all([getMyLeagues(viewer), mayCreate(viewer)])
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
          <Link className="btn" href={approved ? '/leagues/new' : '/start'}>
            {approved ? 'Create a league' : 'Request to start a league'}
          </Link>
        </div>
      </div>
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
                      l.team && (l.submitted ? <Tag tone="live">Roster in</Tag> : <Tag tone="warn">No roster yet</Tag>)
                    )}
                  </div>
                </div>
                <ArrowRight size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-[14.5px] text-muted">
        Want to look around first?{' '}
        <Link className="tap-target inline-flex items-center text-brand underline" href="/l/demo">
          See last year’s playoffs replayed
        </Link>
      </p>
    </PlainShell>
  )
}

const STEPS = [
  ['Draft Your Team', 'At least one player from all 14 playoff teams, but no more than two from any of them.'],
  ['Watch The Action', 'No lineups, no waivers, no trades. Any injured or eliminated players get you zeroes.'],
  [
    'Cash In Or Crash Out',
    'Most points after the Super Bowl wins it all. Everyone else goes home mad at their kicker.',
  ],
]

function Landing() {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#0c1a35] text-[#f5f8fd]">
      <Gridiron faint />
      <header className="relative mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 pt-6 sm:px-8">
        <Logo height={44} />
        <Link
          href="/login"
          className="tap-target inline-flex items-center px-2 text-[14.5px] font-medium hover:underline"
        >
          Sign in
        </Link>
      </header>
      <div className="relative mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-4 py-12 sm:px-8 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
        <div>
          <h1 className="display text-[clamp(42px,13vw,104px)] italic !leading-[.88] lg:text-[clamp(68px,6.9vw,100px)]">
            The season ends. The fun doesn’t.
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-[#c9d6ee]">
            Overtime Leagues are fantasy football for the NFL postseason. Build one roster, then ride it all the way to
            the Super Bowl...if you’re lucky.
          </p>
          <SignupForm />
          <p className="mt-6 text-[16px] text-[#c9d6ee]">
            Want to run your own league?{' '}
            <Link
              href="/start"
              className="tap-target inline-flex items-center font-semibold text-white underline underline-offset-4"
            >
              Request to start an Overtime League
            </Link>
          </p>
        </div>
        {/* White in dark mode too: it sits on the navy field, not on the page. */}
        <ol className="divide-y divide-[#dde3ec] rounded-xl bg-white px-6 text-[#14100c] sm:px-8">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="py-6 sm:py-7">
              <div className="text-[14px] font-semibold text-[#b8430a]">Step {i + 1}</div>
              <h2 className="display mt-1 text-[28px] leading-none sm:text-[32px]">{title}</h2>
              <p className="mt-2.5 text-[15.5px] leading-relaxed text-[#4a566b]">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </main>
  )
}
