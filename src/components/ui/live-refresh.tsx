'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Keeps a server-rendered page current. router.refresh() re-renders in place, so
 * scores change without the page blanking. It reads our own database, never a
 * stats provider.
 */
export function LiveRefresh({ intervalMs = 30_000, active = true }: { intervalMs?: number; active?: boolean }) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [lastRefresh, setLastRefresh] = useState<number | null>(null)
  const [secondsAgo, setSecondsAgo] = useState(0)

  useEffect(() => {
    if (!active) return

    const refresh = () => {
      // Don't poll a page nobody is looking at.
      if (document.visibilityState !== 'visible') return
      startTransition(() => {
        router.refresh()
        setLastRefresh(Date.now())
      })
    }

    const id = setInterval(refresh, intervalMs)
    // Catch up immediately when a tab comes back after being hidden.
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [router, intervalMs, active])

  // Tick the "updated Ns ago" label independently of the refresh itself.
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => {
      setSecondsAgo(lastRefresh ? Math.round((Date.now() - lastRefresh) / 1000) : 0)
    }, 1000)
    return () => clearInterval(id)
  }, [lastRefresh, active])

  if (!active) return null

  return (
    <span
      className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-dim"
      /* Polite, not assertive: this must not interrupt a screen reader mid-sentence. */
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="live-dot inline-block size-1.5 rounded-full bg-live" aria-hidden />
      {lastRefresh === null ? 'Auto-updating' : secondsAgo < 5 ? 'Updated just now' : `Updated ${secondsAgo}s ago`}
    </span>
  )
}
