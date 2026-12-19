import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { Card, EmptyState, Tag } from '@/components/ui/primitives'
import { PlainShell } from '@/components/ui/page'
import { Submit } from '@/components/ui/form'
import { getMyLeagues, getViewer } from '@/lib/data/access'
import { signOut } from './actions'

export default async function Home() {
  const viewer = await getViewer()
  if (!viewer) return <Landing />
  const leagues = await getMyLeagues(viewer)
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
        {viewer.canCreate && (
          <Link className="btn" href="/leagues/new">
            Create a league
          </Link>
        )}
      </div>
      {leagues.length === 0 ? (
        <Card flush>
          <EmptyState
            title="You’re not in a league yet."
            hint="Open the invite link from your commissioner to join one."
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
                    {l.runs && <Tag tone="brand">Commissioner</Tag>}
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

function Landing() {
  const steps = [
    ['Pick 16 players', 'At least one from all 14 playoff teams, and no more than two from any of them.'],
    ['Lock it before kickoff', 'Change your mind as often as you like until an hour before the first game.'],
    ['Watch it play out', 'No lineups, no waivers, no trades. Just points until the Super Bowl ends.'],
  ]
  return (
    <div className="flex min-h-dvh flex-col">
      <section className="relative overflow-hidden bg-[#0c1a35] text-[#f5f8fd]">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: 'repeating-linear-gradient(100deg, rgba(255,255,255,.05) 0 2px, transparent 2px 8%)' }}
        />
        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pb-24">
          <div className="flex items-center justify-between gap-4">
            <Logo height={44} />
            <Link
              href="/login"
              className="tap-target inline-flex items-center px-2 text-[14.5px] font-medium hover:underline"
            >
              Sign in
            </Link>
          </div>
          <h1 className="display mt-16 max-w-3xl text-[clamp(50px,11vw,108px)] italic !leading-[.88] sm:mt-24">
            The season ends. The fun doesn’t.
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-[#c9d6ee]">
            Overtime Leagues is fantasy football for the NFL playoffs. Build one roster, then ride it all the way to the
            Super Bowl.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/l/demo" className="btn btn-accent">
              See a league in action
            </Link>
            <Link
              href="/l/demo/roster"
              className="btn border border-white/30 !bg-transparent !text-white hover:!bg-white/10"
            >
              Try the roster builder
            </Link>
          </div>
        </div>
      </section>
      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <ol className="grid gap-8 sm:grid-cols-3">
          {steps.map(([t, d], i) => (
            <li key={t}>
              <div className="display text-4xl italic text-accent-text">{i + 1}</div>
              <h2 className="mt-2 text-[17px] font-semibold">{t}</h2>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-12 border-t border-border pt-6 text-[14.5px] text-muted">
          Leagues are invite-only. If you have a link from your commissioner, open it to join.{' '}
          <Link href="/rules" className="tap-target inline-flex items-center text-brand underline">
            Read the rules and scoring
          </Link>
        </p>
      </main>
    </div>
  )
}
