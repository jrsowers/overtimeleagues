'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

/** Ticks to the roster lock, then reloads the page into its locked state. */
export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState<number | null>(null),
    router = useRouter(),
    end = new Date(to).getTime()
  useEffect(() => {
    const t = window.setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= end) {
        window.clearInterval(t)
        router.refresh()
      }
    }, 1000)
    return () => window.clearInterval(t)
  }, [end, router])
  const left = now === null ? null : Math.max(0, Math.floor((end - now) / 1000))
  const parts: [string, number][] =
    left === null
      ? []
      : [
          ['days', Math.floor(left / 86400)],
          ['hrs', Math.floor(left / 3600) % 24],
          ['min', Math.floor(left / 60) % 60],
          ['sec', left % 60],
        ]
  return (
    <div className="flex min-h-[52px] gap-4" role="timer" aria-label="Time until rosters lock">
      {parts.map(([l, v]) => (
        <div key={l}>
          <div className="display text-4xl tnum">{String(v).padStart(2, '0')}</div>
          <div className="eyebrow mt-1">{l}</div>
        </div>
      ))}
    </div>
  )
}
