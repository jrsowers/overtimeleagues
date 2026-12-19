import { fmtKickoff } from '@/lib/format'
import type { GameRow } from '@/lib/season/status'
import { TeamLogo } from '@/components/ui/player-headshot'
import { LiveBadge } from '@/components/ui/primitives'
/** This round's games, with whoever is ahead in bold. */
export function GamesStrip({ games }: { games: GameRow[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {games.map((g) => (
        <li key={g.id} className="rounded-lg border border-border bg-surface px-3 py-2.5">
          <div className="mb-1.5 flex min-h-5 items-center justify-between text-[12.5px] text-muted">
            {g.state === 'in' ? <LiveBadge /> : <span>{g.state === 'post' ? 'Final' : fmtKickoff(g.kickoff)}</span>}
            {g.state === 'in' && <span>{g.detail}</span>}
          </div>
          {(
            [
              [g.away, g.away_score, g.home_score],
              [g.home, g.home_score, g.away_score],
            ] as const
          ).map(([t, s, o], i) => (
            <div
              key={i}
              className={`flex items-center gap-2 py-0.5 text-[14px] ${s > o ? 'font-semibold' : g.state === 'post' ? 'text-muted' : ''}`}
            >
              {t ? <TeamLogo team={t} /> : <span className="size-5" />}
              <span className="flex-1">{t ?? 'To be decided'}</span>
              {g.state !== 'pre' && <span className="tnum">{s}</span>}
            </div>
          ))}
        </li>
      ))}
    </ul>
  )
}
