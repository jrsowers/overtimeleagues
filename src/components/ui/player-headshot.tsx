'use client'
import { useState } from 'react'

/** Sleeper has a photo for nearly every player; a defense shows its team logo. Missing photos fall back to initials. */
export function PlayerHeadshot({
  playerId,
  name,
  team,
  position,
  size = 36,
}: {
  playerId: string
  name: string
  team: string
  position: string
  size?: number
}) {
  const [failed, setFailed] = useState(false),
    def = position === 'DEF'
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-full border border-border bg-surface-2"
      style={{ width: size, height: size }}
    >
      {failed ? (
        <span
          aria-hidden
          className="flex size-full items-center justify-center font-mono font-bold text-muted"
          style={{ fontSize: size * 0.34 }}
        >
          {name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={def ? teamLogo(team) : `https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={def ? 'size-full object-contain p-1' : 'size-full object-cover object-top'}
        />
      )}
    </div>
  )
}
export const teamLogo = (team: string, px = 80) =>
  `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${team === 'WAS' ? 'wsh' : team.toLowerCase()}.png&w=${px}&h=${px}`
export function TeamLogo({ team, size = 20 }: { team: string; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={teamLogo(team)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  )
}
