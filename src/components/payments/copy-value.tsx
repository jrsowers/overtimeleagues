'use client'
import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function CopyValue({ text, what }: { text: string; what: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-quiet !px-3 text-[13.5px]"
      aria-label={done ? 'Copied' : `Copy ${what}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 2000)
        } catch {}
      }}
    >
      {done ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      {done ? 'Copied' : 'Copy'}
    </button>
  )
}
