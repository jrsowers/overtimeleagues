import { HOST } from '@/content/host'

const SIZES = {
  compact: { avatar: 44, name: 17 },
  inline: { avatar: 60, name: 22 },
  card: { avatar: 88, name: 26 },
} as const

/** Blitz, at three sizes. `card` closes a recap, carries the bio and stands in for a signature. */
export function Byline({ variant = 'inline' }: { variant?: keyof typeof SIZES }) {
  const s = SIZES[variant],
    card = variant === 'card'
  return (
    <div
      className={
        card
          ? 'mt-10 flex flex-col gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-start'
          : 'flex items-center gap-3'
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a small local file at a fixed size */}
      <img
        src={HOST.avatar}
        alt={card ? `${HOST.name}, grinning and pointing at you in an orange plaid suit` : ''}
        width={s.avatar}
        height={s.avatar}
        className="shrink-0 rounded-full border-2 border-accent object-cover"
        style={{ width: s.avatar, height: s.avatar }}
      />
      <div className="min-w-0">
        <div className="display leading-tight" style={{ fontSize: s.name }}>
          {HOST.name}
        </div>
        <div className="text-[13px] text-muted">{HOST.title}</div>
        {card && <p className="mt-2.5 text-[15px] leading-relaxed">{HOST.bio}</p>}
      </div>
    </div>
  )
}
