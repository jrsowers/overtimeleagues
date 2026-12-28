'use client'
import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

function useCopy(text: string) {
  const [done, setDone] = useState(false)
  return [
    done,
    async () => {
      try {
        await navigator.clipboard.writeText(text)
        setDone(true)
        setTimeout(() => setDone(false), 2000)
      } catch {}
    },
  ] as const
}
export function CopyValue({ text, what }: { text: string; what: string }) {
  const [done, copy] = useCopy(text)
  return (
    <button
      type="button"
      className="btn btn-quiet !px-3 text-[13.5px]"
      aria-label={done ? 'Copied' : `Copy ${what}`}
      onClick={copy}
    >
      {done ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      {done ? 'Copied' : 'Copy'}
    </button>
  )
}
/** Just the icon, for beside a link. It says so for two seconds once it has copied. */
export function CopyIcon({ text, what }: { text: string; what: string }) {
  const [done, copy] = useCopy(text)
  return (
    <button
      type="button"
      className="tap-target inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-1 text-[13.5px] font-semibold text-brand hover:bg-surface-2"
      aria-label={done ? 'Copied' : `Copy ${what}`}
      title={done ? undefined : 'Copy link'}
      onClick={copy}
    >
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {done && 'Copied'}
    </button>
  )
}
