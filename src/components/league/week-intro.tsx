'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { BRAND, MarkShapes } from '@/components/brand/logo'
import { Gridiron } from '@/components/ui/gridiron'
import { choreograph, type Scramble, type ScrambleRow } from '@/lib/shuffle/choreograph'
import { StandingsScramble } from './standings-scramble'
import { ROUNDS } from '@/lib/season/config'
import { useClock } from '@/lib/use-clock'

export interface IntroFact {
  value: string
  label: string
}
const EVENT = 'overtime:intro'
/** The title card fades during the handoff, with the scramble already standing behind it. */
type Phase = 'title' | 'handoff' | 'scramble'
const PHASE_MS = { title: 3450, handoff: 500 }
type Request = { round: number; only?: 'scramble' }

/**
 * Plays once per league per round, the first time someone opens their league
 * that week. Skippable, and a still card for anyone who prefers less motion.
 */
export function WeekIntro({
  slug,
  round,
  facts,
  auto,
  scrambles,
}: {
  slug: string
  round: number
  facts: IntroFact[]
  auto: boolean
  /** Who moved where going into each round. Empty when there is nothing to show. */
  scrambles: Record<number, ScrambleRow[]>
}) {
  const [playing, setPlaying] = useState<number | null>(null),
    [phase, setPhase] = useState<Phase>('title'),
    [scramble, setScramble] = useState<Scramble | null>(null),
    [paused, setPaused] = useState(false),
    root = useRef<HTMLDivElement>(null),
    skip = useRef<HTMLButtonElement>(null),
    frozen = useRef<Animation[]>([])
  const close = useCallback(() => setPlaying(null), [])
  // The scramble keeps its own time from here and closes the intro when it is over.
  useClock(
    playing === null ? 'closed' : phase,
    phase === 'scramble' ? 0 : PHASE_MS[phase],
    paused || playing === null || phase === 'scramble',
    () => (phase === 'title' ? setPhase('handoff') : scramble ? setPhase('scramble') : close()),
  )
  const togglePause = () => {
    if (paused) frozen.current.forEach((a) => a.play())
    else {
      // Only what is moving now: playing a finished animation would run it again.
      frozen.current = (root.current?.getAnimations({ subtree: true }) ?? []).filter((a) => a.playState === 'running')
      frozen.current.forEach((a) => a.pause())
    }
    setPaused(!paused)
  }
  useEffect(() => {
    const play = ({ round: r, only }: Request) => {
      setPaused(false)
      setScramble(choreograph(scrambles[r] ?? []))
      setPhase(only === 'scramble' ? 'scramble' : 'title')
      setPlaying(r)
    }
    const onReplay = (e: Event) => play((e as CustomEvent<Request>).detail)
    window.addEventListener(EVENT, onReplay)
    let start = 0
    if (auto) {
      const key = `${EVENT}:${slug}:${round}`
      let seen = true
      try {
        seen = localStorage.getItem(key) === '1'
      } catch {}
      if (!seen)
        start = window.setTimeout(() => {
          try {
            localStorage.setItem(key, '1')
          } catch {}
          play({ round })
        }, 60)
    }
    return () => {
      window.removeEventListener(EVENT, onReplay)
      window.clearTimeout(start)
    }
  }, [slug, round, auto, scrambles])
  useEffect(() => {
    if (playing === null) return
    const back = document.activeElement as HTMLElement | null
    skip.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      back?.focus?.({ preventScroll: true })
    }
  }, [playing, close])
  if (playing === null) return null
  const r = ROUNDS[playing - 1]
  return (
    <div
      ref={root}
      key={playing}
      className="fixed inset-0 z-[100] text-[#f5f8fd]"
      role="dialog"
      aria-modal="true"
      aria-label={`${r.name} round`}
    >
      {scramble && phase !== 'title' && (
        <StandingsScramble scramble={scramble} round={r.name} paused={paused} onDone={close} />
      )}
      {phase !== 'scramble' && <TitleCard round={playing} facts={facts} />}
      <div className="absolute right-4 top-[max(12px,env(safe-area-inset-top))] z-10 flex gap-2">
        <button
          type="button"
          onClick={togglePause}
          aria-label={paused ? 'Play' : 'Pause'}
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-white/30 bg-[#0c1a35]/80 px-3 text-[14px] font-medium text-white hover:bg-[#1c2f57]"
        >
          {paused ? <Play size={17} fill="currentColor" /> : <Pause size={17} fill="currentColor" />}
          <span className="hidden sm:inline">{paused ? 'Play' : 'Pause'}</span>
        </button>
        <button
          ref={skip}
          type="button"
          onClick={close}
          className="min-h-11 rounded-md border border-white/30 bg-[#0c1a35]/80 px-4 text-[14px] font-medium text-white hover:bg-[#1c2f57]"
        >
          Skip
        </button>
      </div>
    </div>
  )
}
function TitleCard({ round, facts }: { round: number; facts: IntroFact[] }) {
  const r = ROUNDS[round - 1]
  return (
    <div className="intro">
      <Gridiron motion="run" />
      <svg className="intro-ball" viewBox="-30 -20 60 40" aria-hidden>
        <path fill={BRAND.orange} d="M-25.5 0C-14-17.5 14-17.5 25.5 0 14 17.5-14 17.5-25.5 0Z" />
        <path stroke="#fff" strokeWidth="3" strokeLinecap="round" d="M-10.5 0h21M-6-4.2v8.4M0-4.2v8.4M6-4.2v8.4" />
      </svg>
      <div className="relative flex h-full flex-col items-center justify-center px-5 text-center">
        <svg className="intro-mark size-24 sm:size-32" viewBox="0 0 100 99" aria-hidden>
          <MarkShapes ink={BRAND.white} ball="transparent" lace="transparent" />
          <g className="intro-hand">
            <g transform="translate(50 56.5) rotate(-45)">
              <path fill={BRAND.orange} d="M-25.5 0C-14-17.5 14-17.5 25.5 0 14 17.5-14 17.5-25.5 0Z" />
              <path
                stroke="#fff"
                strokeWidth="3"
                strokeLinecap="round"
                d="M-10.5 0h21M-6-4.2v8.4M0-4.2v8.4M6-4.2v8.4"
              />
            </g>
          </g>
        </svg>
        <div
          className="intro-line mt-6 font-mono text-[12px] font-semibold uppercase tracking-[.22em] text-[#ff9550]"
          style={{ animationDelay: '800ms' }}
        >
          Round {r.round} of 4
        </div>
        <div className="intro-title display mt-2 text-[clamp(50px,15vw,150px)] leading-[.86]">{r.name}</div>
        <p className="intro-line mt-4 text-[16px] text-[#c9d6ee] sm:text-[19px]" style={{ animationDelay: '1300ms' }}>
          {r.tagline}
        </p>
        {facts.length > 0 && (
          <dl className="mt-8 flex gap-3 sm:gap-5">
            {facts.map((f, i) => (
              <div
                key={f.label}
                className="intro-line min-w-24 border-t-2 border-accent bg-white/6 px-3 py-2.5"
                style={{ animationDelay: `${1550 + i * 130}ms` }}
              >
                <dd className="display text-3xl tnum sm:text-4xl">{f.value}</dd>
                <dt className="mt-1 text-[12px] text-[#c9d6ee]">{f.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="intro-slash" />
    </div>
  )
}
export function ReplayIntro({ children, ...detail }: Request & { children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="btn btn-quiet"
      onClick={() => window.dispatchEvent(new CustomEvent<Request>(EVENT, { detail }))}
    >
      {children}
    </button>
  )
}
