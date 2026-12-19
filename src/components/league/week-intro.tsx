'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BRAND, MarkShapes } from '@/components/brand/logo'
import { ROUNDS } from '@/lib/season/config'

export interface IntroFact {
  value: string
  label: string
}
const EVENT = 'overtime:intro',
  RUN_MS = 3950

/**
 * Plays once per league per round, the first time someone opens their league
 * that week. Skippable, and a still card for anyone who prefers less motion.
 */
export function WeekIntro({
  slug,
  round,
  facts,
  auto,
}: {
  slug: string
  round: number
  facts: IntroFact[]
  auto: boolean
}) {
  const [playing, setPlaying] = useState<number | null>(null),
    skip = useRef<HTMLButtonElement>(null),
    timer = useRef(0)
  const close = useCallback(() => {
    window.clearTimeout(timer.current)
    setPlaying(null)
  }, [])
  useEffect(() => {
    const play = (r: number) => {
      window.clearTimeout(timer.current)
      setPlaying(r)
      timer.current = window.setTimeout(() => setPlaying(null), RUN_MS)
    }
    const onReplay = (e: Event) => play((e as CustomEvent<number>).detail ?? round)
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
          play(round)
        }, 60)
    }
    return () => {
      window.removeEventListener(EVENT, onReplay)
      window.clearTimeout(start)
      window.clearTimeout(timer.current)
    }
  }, [slug, round, auto])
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
    <div key={playing} className="intro" role="dialog" aria-modal="true" aria-label={`${r.name} round`} onClick={close}>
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
      <button
        ref={skip}
        type="button"
        onClick={close}
        className="absolute bottom-[max(20px,env(safe-area-inset-bottom))] right-5 min-h-11 rounded-md border border-white/30 bg-[#0c1a35]/70 px-4 text-[14px] font-medium text-white hover:bg-white/10"
      >
        Skip
      </button>
    </div>
  )
}
export function ReplayIntro({ round, children }: { round: number; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="btn btn-quiet"
      onClick={() => window.dispatchEvent(new CustomEvent(EVENT, { detail: round }))}
    >
      {children}
    </button>
  )
}
