'use client'
import { TourStop } from '@/components/ui/tour'
import { HOST } from '@/content/host'
import { STEPS } from './tour-steps'
import type { BuilderTour } from './use-builder-tour'

/** The way back in, for anyone who skipped it or wants to see it again. */
export function TourInvite({ onStart, disabled }: { onStart: () => void; disabled?: boolean }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-border bg-surface p-3.5 sm:px-5">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small local file at a fixed size */}
      <img
        src={HOST.avatar}
        alt=""
        width={52}
        height={52}
        className="size-13 shrink-0 rounded-full border-2 border-accent object-cover"
      />
      <p className="min-w-[180px] flex-1 text-[14.5px] leading-snug text-muted">
        <strong className="block text-[16px] text-text">New here?</strong>
        Let {HOST.name} show you how to build a roster. It takes about two minutes.
      </p>
      <button type="button" className="btn btn-accent max-sm:w-full" disabled={disabled} onClick={onStart}>
        Show Me How
      </button>
    </div>
  )
}
export function BuilderTourStop({ tour }: { tour: BuilderTour }) {
  const { step, at, aside, c, mine } = tour
  if (!step || at === null) return null
  const first = at === 0,
    last = at === STEPS.length - 1
  return (
    <TourStop
      id={step.id}
      at={step.at}
      open={Boolean(step.task)}
      dock={step.id === 'check' || step.id === 'ready' ? 'top' : 'bottom'}
      label={`Tour with ${HOST.name}, step ${at + 1} of ${STEPS.length}`}
      image={HOST.avatar}
      aside={first ? HOST.greeting : aside}
      task={step.task?.(c)}
      count={[at + 1, STEPS.length]}
      onBack={first ? undefined : tour.back}
      onNext={last ? undefined : () => tour.next(false)}
      onEnd={() => tour.end()}
      actions={
        first ? (
          <>
            <button type="button" className="btn btn-accent" onClick={() => tour.next(false)}>
              Show Me How
            </button>
            <button type="button" className={ghost} onClick={() => tour.end()}>
              Skip The Tour
            </button>
          </>
        ) : last && c.live ? (
          // The practice roster goes no further in a real league. Their own comes back.
          <button type="button" className="btn btn-accent" onClick={() => tour.end()}>
            {mine?.length ? 'Back To My Roster' : 'Build My Own'}
          </button>
        ) : last ? (
          <>
            <button type="button" className="btn btn-accent" onClick={() => tour.end('fresh')}>
              Build My Own
            </button>
            <button type="button" className={ghost} onClick={() => tour.end('keep')}>
              Keep This Roster
            </button>
          </>
        ) : undefined
      }
    >
      {step.say(c)}
    </TourStop>
  )
}
const ghost = 'btn border border-white/45 !bg-transparent !text-white hover:!bg-white/10'
