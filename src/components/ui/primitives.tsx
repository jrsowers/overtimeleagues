/**
 * Core visual vocabulary. Every screen is assembled from these.
 */
import type { ReactNode } from 'react'

/* ---------- Eyebrow: the specimen tag ---------- */
export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`eyebrow ${className}`}>{children}</div>
}

/* ---------- Section header ---------- */
export function SectionHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4 border-b border-border pb-2">
      <div>
        {eyebrow && <Eyebrow className="mb-1">{eyebrow}</Eyebrow>}
        <h2 className="display text-2xl">{title}</h2>
      </div>
      {action}
    </div>
  )
}

/* ---------- Tag: category / status pill ---------- */
type Tone = 'neutral' | 'brand' | 'live' | 'win' | 'loss' | 'warn' | 'violet'

const TONE: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted border-border',
  brand: 'bg-brand-soft text-brand border-brand/25',
  live: 'bg-live-soft text-live border-live/30',
  win: 'bg-live-soft text-win border-live/30',
  loss: 'bg-loss-soft text-loss border-loss/30',
  warn: 'bg-warn-soft text-warn border-warn/30',
  // Injured reserve. Distinct from warn's amber.
  violet: 'bg-violet-soft text-violet border-violet/30',
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] ${TONE[tone]}`}
    >
      {children}
    </span>
  )
}

/* ---------- Live indicator ----------
   Dot + word. Never color alone. */
export function LiveBadge({ label = 'Live' }: { label?: string }) {
  return (
    <Tag tone="live">
      <span className="live-dot inline-block size-1.5 rounded-full bg-live" aria-hidden />
      {label}
    </Tag>
  )
}

/* ---------- Stat tile ---------- */
export function StatTile({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: string
  sub?: string
  tone?: 'brand' | 'live' | 'loss'
}) {
  const color = tone === 'brand' ? 'text-brand' : tone === 'live' ? 'text-live' : tone === 'loss' ? 'text-loss' : ''
  return (
    <div className="rounded-lg border border-border bg-surface px-3.5 py-3">
      <Eyebrow>{label}</Eyebrow>
      <div className={`display mt-1.5 text-[26px] tnum ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  )
}

/* ---------- Card ---------- */
export function Card({
  children,
  className = '',
  flush = false,
}: {
  children: ReactNode
  className?: string
  flush?: boolean
}) {
  return (
    <div className={`overflow-hidden rounded-lg border border-border bg-surface ${flush ? '' : 'p-4'} ${className}`}>
      {children}
    </div>
  )
}

/* ---------- Empty state ---------- */
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="text-sm font-medium text-muted">{title}</p>
      {hint && <p className="mt-1 text-xs text-dim">{hint}</p>}
    </div>
  )
}

/* ---------- Skeleton ----------
   Never blank a live scoreboard to refresh it. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-2 ${className}`} aria-hidden />
}

/* ---------- Trophy ----------
   Place decides the metal: gold, silver, bronze. Color alone never carries it
   — the place number sits beside it. */
const TROPHY_METAL: Record<number, { from: string; to: string; label: string }> = {
  1: { from: '#ffe89a', to: '#b8790a', label: 'First place' },
  2: { from: '#e8edf3', to: '#8d98a6', label: 'Second place' },
  3: { from: '#f0c9a4', to: '#8a5524', label: 'Third place' },
}

export function Trophy({ place, className = 'w-4' }: { place: number; className?: string }) {
  const metal = TROPHY_METAL[place] ?? TROPHY_METAL[3]
  const id = `trophy-${place}`
  return (
    <svg viewBox="2.5 2.5 19 18" className={`shrink-0 ${className}`} role="img" aria-label={metal.label}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={metal.from} />
          <stop offset="100%" stopColor={metal.to} />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M7 3h10v2h3a1 1 0 0 1 1 1v2a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 15.9V18h3a1 1 0 0 1 0 2H8a1 1 0 0 1 0-2h3v-2.1A5 5 0 0 1 7.3 12H7a4 4 0 0 1-4-4V6a1 1 0 0 1 1-1h3V3zm0 4H5v1a2 2 0 0 0 2 2V7zm10 3a2 2 0 0 0 2-2V7h-2v3z"
      />
    </svg>
  )
}
