import { fmtKickoff } from '@/lib/format'
import type { GameRow } from '@/lib/season/status'
import { roundName } from '@/lib/season/config'
import { TeamLogo } from '@/components/ui/player-headshot'
import { LiveBadge } from '@/components/ui/primitives'

const COLUMNS: Record<number, string> = {
  1: 'sm:max-w-sm',
  2: 'grid-cols-2 sm:max-w-3xl',
  4: 'grid-cols-2 md:grid-cols-4',
}
/** ESPN lists a game before its time is set, with a midnight placeholder for a kickoff. */
const kickoff = (g: GameRow) => (g.detail === 'TBD' ? 'Time to be set' : `${fmtKickoff(g.kickoff)} ET`)

/** The NFL's games this week, with whoever is ahead in bold. */
export function GamesStrip({ round, games }: { round: number; games: GameRow[] }) {
  if (!games.length) return null
  return (
    <section aria-label={`${roundName(round)} games`} className="mb-6">
      <h2 className="eyebrow mb-2">
        {roundName(round)} {games.length === 1 ? 'game' : 'games'}
      </h2>
      <ul className={`grid gap-2 ${COLUMNS[games.length] ?? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6'}`}>
        {games.map((g) => (
          <li
            key={g.id}
            className={`min-w-0 rounded-lg border bg-surface px-3 py-2.5 ${g.state === 'in' ? 'border-live/50' : 'border-border'}`}
          >
            <div className="mb-1.5 flex min-h-5 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12.5px] text-muted">
              {g.state === 'in' ? (
                <>
                  <LiveBadge />
                  <span>{g.detail}</span>
                </>
              ) : (
                <span>{g.state === 'post' ? (g.detail ?? 'Final') : kickoff(g)}</span>
              )}
            </div>
            {(
              [
                [g.away, g.away_score, g.home_score],
                [g.home, g.home_score, g.away_score],
              ] as const
            ).map(([t, s, o], i) => (
              <div
                key={i}
                className={`flex items-center gap-2 py-0.5 text-[15px] ${g.state !== 'pre' && s > o ? 'font-bold' : g.state === 'post' ? 'text-muted' : 'font-medium'}`}
              >
                {t ? <TeamLogo team={t} size={22} /> : <span className="size-[22px]" />}
                <span className="min-w-0 flex-1">{t ?? 'TBD'}</span>
                {g.state !== 'pre' && <span className="display text-[21px] tnum">{s}</span>}
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  )
}
