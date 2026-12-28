'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronsUpDown, Plus } from 'lucide-react'

export interface SwitchLeague {
  slug: string
  name: string
  /** Their team there, or null when they only run it. */ team: string | null
}
/** Moves between leagues on one account, staying on the same kind of page where both leagues have it. */
export function LeagueSwitcher({
  slug,
  leagueName,
  leagues,
  pathname,
}: {
  slug: string
  leagueName: string
  leagues: SwitchLeague[]
  pathname: string
}) {
  const [openedOn, setOpenedOn] = useState<string | null>(null),
    open = openedOn === pathname,
    box = useRef<HTMLDivElement>(null),
    page = pathname.match(/^\/l\/[^/]+(\/(?:roster|recaps|rules))(?:\/|$)/)?.[1] ?? '',
    others = leagues.filter((l) => l.slug !== slug)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
        if (!box.current?.contains(e.target as Node)) setOpenedOn(null)
      },
      key = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpenedOn(null)
      }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const row = 'tap-target flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left hover:bg-white/8'
  return (
    <div ref={box} className="mt-5 px-2">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${leagueName}. Switch league`}
        onClick={() => setOpenedOn(open ? null : pathname)}
        className={`${row} justify-between border border-white/12 text-rail-text`}
      >
        <span className="min-w-0">
          <span className="eyebrow block !text-rail-muted">League</span>
          <span className="mt-0.5 block break-words text-[15px] font-semibold leading-snug">{leagueName}</span>
        </span>
        <ChevronsUpDown size={16} aria-hidden className="shrink-0 text-rail-text/70" />
      </button>
      {open && (
        <div className="mt-1 rounded-md bg-white/6 p-1">
          <ul aria-label="Your other leagues" className="max-h-72 overflow-y-auto">
            {others.map((l) => (
              <li key={l.slug}>
                <Link href={`/l/${l.slug}${page}`} className={row}>
                  <span className="min-w-0">
                    <span className="block break-words text-[14px] font-medium leading-snug text-rail-text">
                      {l.name}
                    </span>
                    <span className="block break-words text-[12.5px] leading-snug text-rail-text/70">
                      {l.team ?? 'You run this league'}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            {!others.length && (
              <li className="px-2.5 py-2 text-[13px] text-rail-text/75">You’re not in any other leagues.</li>
            )}
          </ul>
          <Link href="/leagues/new" className={`${row} text-[13.5px] font-medium text-rail-text`}>
            <Plus size={16} aria-hidden className="shrink-0" />
            Create a league
          </Link>
        </div>
      )}
    </div>
  )
}
