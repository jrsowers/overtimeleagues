import { fmtDateTime } from '@/lib/format'
import { roundName } from '@/lib/season/config'
import { gameClock, type GameRow, type Odds } from '@/lib/season/status'
import { TeamLogo } from '@/components/ui/player-headshot'

const COLUMNS: Record<number, string> = {
  1: 'sm:max-w-lg',
  2: 'sm:grid-cols-2',
  4: 'sm:grid-cols-2',
}
/** ESPN lists a game before its time is set, with a midnight placeholder for a kickoff. */
const kickoff = (g: GameRow) => (g.detail === 'TBD' ? 'Time to be set' : fmtDateTime(g.kickoff))
/** A non-breaking hyphen, so a narrow tile never splits a price from its minus sign. */
const signed = (n: number) => (n > 0 ? `+${n}` : `\u2011${-n}`)

/** The NFL's games this week: when, where, who is ahead and who was supposed to be. */
export function GamesStrip({ round, games }: { round: number; games: GameRow[] }) {
  if (!games.length) return null
  return (
    <section aria-label={`${roundName(round)} games`} className="mb-6">
      <h2 className="eyebrow mb-2">
        {roundName(round)} {games.length === 1 ? 'game' : 'games'}
      </h2>
      {/* On a phone the tiles swipe sideways, so a stadium fits on one line and the standings stay close. */}
      <ul
        tabIndex={games.length > 1 ? 0 : undefined}
        aria-label={games.length > 1 ? 'Games, scrolls sideways on a phone' : undefined}
        className={`-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:p-0 ${COLUMNS[games.length] ?? 'sm:grid-cols-2 lg:grid-cols-3'}`}
      >
        {games.map((g) => (
          <li
            key={g.id}
            className={`flex min-w-0 shrink-0 snap-start flex-col rounded-lg border bg-surface px-3 py-2.5 ${games.length > 1 ? 'w-[92%] sm:w-auto' : 'w-full'} ${g.state === 'in' ? 'border-live/50' : 'border-border'}`}
          >
            <div className="mb-2 border-b border-border pb-2 text-[12.5px] leading-snug text-muted">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-text">{kickoff(g)}</span>
                {g.state !== 'pre' && (
                  <span
                    className={`shrink-0 whitespace-nowrap font-bold tnum ${g.state === 'in' ? 'text-live' : 'text-text'}`}
                  >
                    {gameClock(g)}
                  </span>
                )}
              </div>
              {g.venue && (
                <p className="mt-0.5 flex whitespace-nowrap" title={[g.venue, g.venue_city].filter(Boolean).join(', ')}>
                  <span className="truncate">{g.venue}</span>
                  {g.venue_city && (
                    <span className="shrink-0">
                      <span className="mx-1.5 text-border-strong" aria-hidden>
                        |
                      </span>
                      {g.venue_city}
                    </span>
                  )}
                </p>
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
            {g.odds && <Line g={g} o={g.odds} />}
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
