/** Cover art for a recap: field, round name and a ghost numeral. Drawn, so a recap never waits on an image. */
import { roundName } from '@/lib/season/config'

export function RecapCover({
  round,
  size = 'card',
  className = '',
}: {
  round: number
  size?: 'card' | 'hero'
  className?: string
}) {
  const hero = size === 'hero'
  return (
    <div aria-hidden className={`relative overflow-hidden bg-[#0c1a35] ${className}`}>
      <div
        className="absolute inset-0"
        style={{ background: 'repeating-linear-gradient(100deg, rgba(255,255,255,.07) 0 2px, transparent 2px 9%)' }}
      />
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(120% 90% at 8% 4%, rgba(244,115,33,.38) 0%, rgba(12,26,53,0) 58%)' }}
      />
      <div className={`relative flex h-full items-end justify-between ${hero ? 'p-5 sm:p-8' : 'p-4'}`}>
        <div>
          <div className="font-mono uppercase tracking-[0.18em] text-[#b9c8e4]" style={{ fontSize: hero ? 11 : 9.5 }}>
            Round {round}
          </div>
          <div
            className="display whitespace-nowrap italic leading-none text-white"
            style={{ fontSize: hero ? 'clamp(34px, 9vw, 64px)' : 'clamp(25px, 7vw, 36px)' }}
          >
            {roundName(round)}
          </div>
        </div>
        <div
          className="display leading-none text-white/10"
          style={{ fontSize: hero ? 'clamp(84px, 24vw, 170px)' : 90, marginBottom: '-0.16em' }}
        >
          {round}
        </div>
      </div>
    </div>
  )
}
