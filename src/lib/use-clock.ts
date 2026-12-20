'use client'
import { useEffect, useEffectEvent, useRef } from 'react'

/** Calls `onEnd` once, `ms` after `step` begins. Pausing keeps whatever time was left. */
export function useClock(step: string | number, ms: number, paused: boolean, onEnd: () => void) {
  const end = useEffectEvent(onEnd),
    clock = useRef<{ step: string | number | null; left: number }>({ step: null, left: 0 })
  useEffect(() => {
    if (clock.current.step !== step) clock.current = { step, left: ms }
    if (paused) return
    const c = clock.current,
      began = performance.now(),
      t = window.setTimeout(() => end(), c.left)
    return () => {
      window.clearTimeout(t)
      c.left -= performance.now() - began
    }
  }, [step, ms, paused])
}
