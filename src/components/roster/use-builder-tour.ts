'use client'
import { useEffect, useEffectEvent, useState } from 'react'
import { planTour, type TourPlan } from '@/lib/roster/tour-plan'
import type { BuilderPlayer, BuilderTeam } from './roster-builder'
import { FRESH, STEPS, type BuilderUi, type TourContext } from './tour-steps'

const SEEN = 'overtime:builder-tour',
  /** Long enough to see your own tap land before the page moves on. */ BEAT = 650
interface Tour {
  at: number
  /** The page as each step found it, so going back puts it back. */
  entries: BuilderUi[]
  /** The visitor's own picks and filters, returned if they leave early. */
  before: BuilderUi
  plan: TourPlan | null
  /** Blitz's reaction to what they just did, or to what they shouldn't have. */
  aside: string | null
}

/** Runs the builder tour: which step it's on, what the page looks like there, and what may be touched. */
export function useBuilderTour({
  on,
  ui,
  apply,
  pool,
  players,
  teams,
}: {
  on: boolean
  ui: BuilderUi
  apply: (ui: BuilderUi) => void
  pool: BuilderPlayer[]
  players: Map<string, BuilderPlayer>
  teams: BuilderTeam[]
}) {
  const [tour, setTour] = useState<Tour | null>(null)
  const about = (at: BuilderUi, plan: TourPlan | null): TourContext => ({
      ui: at,
      plan,
      pool,
      players,
      teams,
      nick: (t) => teams.find((x) => x.team === t)?.nickname ?? 'team',
    }),
    step = tour && STEPS[tour.at],
    c = about(ui, tour?.plan ?? null),
    finished = Boolean(tour && step?.done?.(ui, tour.entries[tour.at], c))

  const start = () => {
    apply(FRESH)
    setTour({ at: 0, entries: [FRESH], before: ui, plan: null, aside: null })
  }
  const next = (byHand: boolean) => {
    if (!tour || !step || tour.at === STEPS.length - 1) return
    const now = byHand || finished ? ui : { ...ui, ...step.auto?.(c) },
      to = STEPS[tour.at + 1],
      plan = to.id === 'fill' ? planTour(now.picks, pool, teams) : tour.plan,
      entry = { ...now, ...to.enter?.(about(now, plan)) },
      was = tour.entries[tour.at].picks,
      moved = [...now.picks, ...was].find(
        (p) => now.picks.some((x) => x.player_id === p.player_id) !== was.some((x) => x.player_id === p.player_id),
      )
    apply(entry)
    setTour({
      ...tour,
      at: tour.at + 1,
      entries: [...tour.entries.slice(0, tour.at + 1), entry],
      plan,
      // Praise is for people who did it themselves.
      aside: byHand
        ? (step.cheer?.(about(now, plan), moved ? (players.get(moved.player_id) ?? null) : null) ?? null)
        : null,
    })
  }
  const back = () => {
    if (!tour?.at) return
    apply(tour.entries[tour.at - 1])
    setTour({ ...tour, at: tour.at - 1, entries: tour.entries.slice(0, tour.at), aside: null })
  }
  /** Leaving early returns the page as it was. The last step offers the finished roster, or a clean start. */
  const end = (leave: 'before' | 'keep' | 'fresh' = 'before') => {
    if (!tour) return
    apply(
      leave === 'before' ? tour.before : leave === 'keep' ? { ...ui, checking: false } : { ...FRESH, position: 'QB' },
    )
    setTour(null)
  }
  /** True when this step isn't the time for that. Blitz says why. */
  const refuses = (what: 'add' | 'remove' | 'clear', who: BuilderPlayer | null = null) => {
    if (!tour || !step) return false
    if (finished) return true
    if (what === 'add' ? step.add : what === 'remove' && who && step.remove?.(who, c)) return false
    setTour({ ...tour, aside: step.refuse?.(c, who) ?? null })
    return true
  }

  const advance = useEffectEvent(() => next(true))
  useEffect(() => {
    if (!finished) return
    const t = window.setTimeout(() => advance(), BEAT)
    return () => window.clearTimeout(t)
  }, [finished, tour?.at])
  // Opens by itself the first time someone sees the builder.
  const greet = useEffectEvent(() => {
    if (!ui.picks.length) start()
  })
  useEffect(() => {
    if (!on) return
    let seen = true
    try {
      seen = localStorage.getItem(SEEN) === '1'
    } catch {}
    if (seen) return
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(SEEN, '1')
      } catch {}
      greet()
    }, 500)
    return () => window.clearTimeout(t)
  }, [on])

  return { at: tour?.at ?? null, step, aside: tour?.aside ?? null, c, finished, start, next, back, end, refuses }
}
export type BuilderTour = ReturnType<typeof useBuilderTour>
