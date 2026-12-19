import Link from 'next/link'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { BoardRow } from '@/lib/scoring/board'
import { ROUNDS } from '@/lib/season/config'
import { pts } from '@/lib/format'
import { Trophy } from '@/components/ui/primitives'

const Move = ({ r }: { r: BoardRow }) => {
  const d = r.previousRank === null ? 0 : r.previousRank - r.rank
  return d === 0 ? null : (
    <span
      className={`inline-flex items-center font-mono text-[11px] font-semibold ${d > 0 ? 'text-win' : 'text-loss'}`}
    >
      {d > 0 ? <ArrowUp size={11} aria-label="Up" /> : <ArrowDown size={11} aria-label="Down" />}
      {Math.abs(d)}
    </span>
  )
}
/** Phones show total and this round; wider screens add every round. */
export function Leaderboard({
  slug,
  rows,
  mineId,
  round,
  over,
  started,
}: {
  slug: string
  rows: BoardRow[]
  mineId: string | null
  round: number
  over: boolean
  started: boolean[]
}) {
  const cell = 'px-2 py-2.5 text-right tnum'
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <table className="w-full text-[14.5px]">
        <thead>
          <tr className="eyebrow border-b border-border text-right">
            <th className="w-11 py-2 pl-3 text-left sm:w-14">
              <span className="sr-only">Rank</span>
            </th>
            <th className="py-2 text-left">Team</th>
            {ROUNDS.map((r) => (
              <th key={r.round} title={r.name} className={`px-2 py-2 ${r.round === round ? '' : 'max-sm:hidden'}`}>
                <abbr title={r.name} className="no-underline">
                  {r.short}
                </abbr>
              </th>
            ))}
            <th className="px-2 py-2">
              {over ? (
                <abbr title="Players who took the field in the Super Bowl" className="no-underline max-sm:hidden">
                  In SB
                </abbr>
              ) : (
                'Left'
              )}
            </th>
            <th className="py-2 pl-2 pr-3">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={`border-b border-border last:border-0 ${r.id === mineId ? 'state-bar bg-brand-soft [--state:var(--brand)]' : 'hover:bg-surface-2'}`}
            >
              <td className="py-2.5 pl-3">
                <span className="flex items-center gap-1">
                  <span className="display text-xl tnum">
                    {r.tied ? 'T' : ''}
                    {r.rank}
                  </span>
                  {over && r.rank === 1 && <Trophy place={1} />}
                </span>
              </td>
              <td className="min-w-0 py-1">
                <Link
                  href={`/l/${slug}/team/${r.id}`}
                  className="tap-target flex flex-col justify-center hover:underline"
                >
                  <span className="break-words font-semibold leading-tight">{r.team_name}</span>
                  <span className="text-[12.5px] text-muted">
                    {r.manager_name} <Move r={r} />
                  </span>
                </Link>
              </td>
              {ROUNDS.map((x) => (
                <td
                  key={x.round}
                  className={`${cell} ${x.round === round ? 'font-medium' : 'text-muted max-sm:hidden'}`}
                >
                  {started[x.round - 1] ? pts(r.rounds[x.round - 1]) : '–'}
                </td>
              ))}
              <td className={`${cell} text-muted ${over ? 'max-sm:[font-size:0]' : ''}`}>
                {over ? (
                  r.superBowlActive
                ) : (
                  <>
                    {r.remaining}
                    {r.playing > 0 && (
                      <span className="ml-1 text-live" title={`${r.playing} playing now`}>
                        ● {r.playing}
                      </span>
                    )}
                  </>
                )}
              </td>
              <td className="display py-2.5 pl-2 pr-3 text-right text-xl tnum">{pts(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
