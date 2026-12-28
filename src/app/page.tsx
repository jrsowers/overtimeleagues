import Link from 'next/link'
import { Logo } from '@/components/brand/logo'
import { IntroVideo } from '@/components/intro-video'
import { Gridiron } from '@/components/ui/gridiron'
import { getViewer } from '@/lib/data/access'

const STEPS = [
  ['Draft Your Team', 'At least one player from all 14 playoff teams, but no more than two from any of them.'],
  ['Watch The Action', 'No lineups, no waivers, no trades. Any injured or eliminated players get you zeroes.'],
  [
    'Cash In Or Crash Out',
    'Most points after the Super Bowl wins it all. Everyone else goes home mad at their kicker.',
  ],
]

/** The same page for everyone. Signed-in people get a way to their leagues, which live at /dashboard. */
export default async function Home() {
  const viewer = await getViewer(),
    quiet =
      'tap-target inline-flex items-center whitespace-nowrap px-1.5 text-[14.5px] sm:px-2 font-medium hover:underline'
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#0c1a35] text-[#f5f8fd]">
      <Gridiron faint />
      <header className="relative mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 pt-6 sm:gap-4 sm:px-8">
        <Logo className="h-9 w-auto shrink-0 sm:h-11" />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-4">
          {viewer ? (
            <Link href="/dashboard" className={quiet}>
              Your Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className={quiet}>
                Sign In
              </Link>
              {/* The smallest phones have no room for it, and the same button is just below. */}
              <Link
                href="/start"
                className="btn btn-accent !hidden whitespace-nowrap !px-2.5 !text-[13px] sm:!px-4 sm:!text-[14px] min-[390px]:!inline-flex"
              >
                Start A League
              </Link>
            </>
          )}
        </nav>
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
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:gap-4">
            <Link href="/start" className="btn btn-accent !min-h-13 !px-7 !text-[17px]">
              Start A League
            </Link>
            <Link
              href={viewer ? '/dashboard' : '/login'}
              className="btn !min-h-13 border border-white/45 !bg-transparent !px-7 !text-[17px] !text-white hover:!bg-white/10"
            >
              View Your League
            </Link>
          </div>
          <IntroVideo className="mt-3 !min-h-13 w-full !bg-transparent !px-3 !text-[16px] !text-white hover:!bg-white/10 sm:mt-4 sm:-ml-3 sm:w-auto" />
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
