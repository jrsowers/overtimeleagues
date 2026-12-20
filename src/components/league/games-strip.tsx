import { fmtDateTime } from '@/lib/format'
import type { GameRow, Odds } from '@/lib/season/status'
import { roundName } from '@/lib/season/config'
import { TeamLogo } from '@/components/ui/player-headshot'
import { LiveBadge } from '@/components/ui/primitives'

const COLUMNS: Record<number, string> = {
  1: 'sm:max-w-sm',
  2: 'grid-cols-2 sm:max-w-3xl',
  4: 'grid-cols-2 xl:grid-cols-4',
}
/** ESPN lists a game before its time is set, with a midnight placeholder for a kickoff. */
const kickoff = (g: GameRow) => (g.detail === 'TBD' ? 'Time to be set' : fmtDateTime(g.kickoff))
/** A non-breaking hyphen, so a narrow tile never splits a price from its minus sign. */
const signed = (n: number) => (n > 0 ? `+${n}` : `\u2011${-n}`)

/** The NFL's games this week: when, where, who is ahead and who was supposed to be. */
export function GamesStrip({ round, games }: { round: number; games: GameRow[] }) {
  if (!games.length) return null
  const source = games.find((g) => g.odds?.source)?.odds?.source
  return (
    <section aria-label={`${roundName(round)} games`} className="mb-6">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="eyebrow">
          {roundName(round)} {games.length === 1 ? 'game' : 'games'}
        </h2>
        {source && <span className="text-[12px] text-muted">Odds from {source}</span>}
      </div>
      <ul className={`grid gap-2 ${COLUMNS[games.length] ?? 'grid-cols-2 lg:grid-cols-3'}`}>
        {games.map((g) => (
          <li
            key={g.id}
            className={`flex min-w-0 flex-col rounded-lg border bg-surface px-3 py-2.5 ${g.state === 'in' ? 'border-live/50' : 'border-border'}`}
          >
            <div className="mb-1.5 text-[12.5px] leading-snug text-muted">
              {g.state === 'in' ? (
                <span className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <LiveBadge />
                  <span>{g.detail}</span>
                </span>
              ) : (
                g.state === 'post' && <span className="block font-semibold text-text">{g.detail ?? 'Final'}</span>
              )}
              {kickoff(g)}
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
            {g.odds && <Line g={g} o={g.odds} />}
            {g.venue && (
              <p className="mt-auto pt-2 text-[12.5px] leading-snug text-muted">
                {g.venue}
                {g.venue_city && <span className="block">{g.venue_city}</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
function Line({ g, o }: { g: GameRow; o: Odds }) {
  const rows: [string, string | null][] = [
    ['Favorite', o.spread === null ? null : o.favorite ? `${o.favorite} by ${o.spread}` : 'Even'],
    ['Over/under', o.over_under === null ? null : String(o.over_under)],
    [
      'Money line',
      o.away_ml === null || o.home_ml === null
        ? null
        : `${g.away}\u00a0${signed(o.away_ml)}, ${g.home}\u00a0${signed(o.home_ml)}`,
    ],
  ]
  return (
    <dl className="mt-2 space-y-0.5 border-t border-border pt-2 text-[12.5px] leading-snug">
      {rows.map(
        ([k, v]) =>
          v && (
            <div key={k} className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-muted">{k}</dt>
              <dd className="font-semibold tnum">{v}</dd>
            </div>
          ),
      )}
    </dl>
  )
}
