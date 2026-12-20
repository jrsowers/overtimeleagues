'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BRAND, MarkShapes } from '@/components/brand/logo'
import { choreograph, type Scramble, type ScrambleRow } from '@/lib/shuffle/choreograph'
import { StandingsScramble } from './standings-scramble'
import { ROUNDS } from '@/lib/season/config'

export interface IntroFact {
  value: string
  label: string
}
const EVENT = 'overtime:intro',
  RUN_MS = 3950,
  /** The title card starts to fade here, with the scramble already standing behind it. */ HANDOFF_MS = 3450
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
    [title, setTitle] = useState(false),
    [scramble, setScramble] = useState<Scramble | null>(null),
    skip = useRef<HTMLButtonElement>(null),
    timers = useRef<number[]>([])
  const close = useCallback(() => {
    timers.current.forEach(clearTimeout)
    setPlaying(null)
  }, [])
  useEffect(() => {
    const play = ({ round: r, only }: Request) => {
      timers.current.forEach(clearTimeout)
      const next = choreograph(scrambles[r] ?? [])
      setPlaying(r)
      setTitle(only !== 'scramble')
      setScramble(only === 'scramble' ? next : null)
      // The scramble closes itself when its last beat is over.
      timers.current =
        only === 'scramble'
          ? []
          : [
              window.setTimeout(() => setScramble(next), HANDOFF_MS),
              window.setTimeout(() => (next ? setTitle(false) : setPlaying(null)), RUN_MS),
            ]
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
      timers.current.forEach(clearTimeout)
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
      key={playing}
      className="fixed inset-0 z-[100] text-[#f5f8fd]"
      role="dialog"
      aria-modal="true"
      aria-label={`${r.name} round`}
      onClick={close}
    >
      {scramble && <StandingsScramble scramble={scramble} round={r.name} onDone={close} />}
      {title && <TitleCard round={playing} facts={facts} />}
      <button
        ref={skip}
        type="button"
        onClick={close}
        className="absolute right-4 top-[max(12px,env(safe-area-inset-top))] z-10 min-h-11 rounded-md border border-white/30 bg-[#0c1a35]/80 px-4 text-[14px] font-medium text-white hover:bg-white/10"
      >
        Skip
      </button>
    </div>
  )
}
function TitleCard({ round, facts }: { round: number; facts: IntroFact[] }) {
  const r = ROUNDS[round - 1]
  return (
    <div className="intro">
      <div className="intro-field" />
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
