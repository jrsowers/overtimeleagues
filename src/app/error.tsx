'use client'
import { PlainShell } from '@/components/ui/page'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PlainShell>
      <h1 className="display text-[44px]">That didn’t load</h1>
      <p className="mt-3 text-[15px] text-muted">Something went wrong on our side. Your roster and scores are safe.</p>
      <button className="btn mt-6" onClick={reset}>
        Try again
      </button>
    </PlainShell>
  )
}
