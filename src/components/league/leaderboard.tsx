'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { Mascot } from '@/components/ui/mascot'
import { Trophy } from '@/components/ui/primitives'
import { pts } from '@/lib/format'
import { sortRows, topThreeCut, type LeaderRow, type Sort, type SortKey } from '@/lib/scoring/leaderboard'
import { ROUNDS } from '@/lib/season/config'

const COLUMNS: { key: SortKey; label: string }[] = [
  ...ROUNDS.map((r) => ({ key: r.round as SortKey, label: r.name })),
  { key: 'left', label: 'Players Left' },
  { key: 'total', label: 'Total Points' },
]
/** Places gained or lost since the round began. */
const Move = ({ r }: { r: LeaderRow }) => {
  const d = r.previousRank === null ? 0 : r.previousRank - r.rank
  if (!d) return null
  const Arrow = d > 0 ? ArrowUp : ArrowDown
  return (
    <span
      className={`inline-flex h-6 items-center gap-0.5 rounded-full pl-1 pr-2 text-[14px] font-bold leading-none tnum ${d > 0 ? 'bg-live-soft text-win' : 'bg-loss-soft text-loss'}`}
    >
      <Arrow size={16} strokeWidth={3} aria-hidden />
      <span className="sr-only">{d > 0 ? 'Up ' : 'Down '}</span>
      {Math.abs(d)}
    </span>
  )
}

/** One table. Where there is no room for eight columns, each row folds into a card with every number still on it. */
export function Leaderboard({
  slug,
  rows,
  mineId,
  started,
  over,
}: {
  slug: string
  rows: LeaderRow[]
  mineId: string | null
  /** Whether each round has kicked off. */ started: boolean[]
  /** The Super Bowl is final. Nobody gets a trophy before then. */ over: boolean
}) {
  const [sort, setSort] = useState<Sort>({ key: 'total', high: true }),
    cuts = [0, 1, 2, 3].map((i) => topThreeCut(rows.map((r) => r.rounds[i]))),
    ready = (k: SortKey) => typeof k !== 'number' || started[k - 1],
    choose = (key: SortKey) => setSort((s) => (s.key === key ? { key, high: !s.high } : { key, high: true }))
  return (
    <div className="@container">
      <div className="mb-2 flex items-end gap-2 @[720px]:hidden">
        <label className="min-w-0 flex-1 text-[13px] text-muted">
          Sort by
          <select
            className="field mt-1 text-text"
            value={String(sort.key)}
            onChange={(e) => {
              const c = COLUMNS.find((x) => String(x.key) === e.target.value)
              if (c) setSort({ key: c.key, high: true })
            }}
          >
            {COLUMNS.map((c) => (
              <option key={c.key} value={String(c.key)} disabled={!ready(c.key)}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-quiet !px-3" onClick={() => setSort((s) => ({ ...s, high: !s.high }))}>
          {sort.high ? <ArrowDown size={16} aria-hidden /> : <ArrowUp size={16} aria-hidden />}
          {sort.high ? 'High to low' : 'Low to high'}
        </button>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {/* Roles are spelled out because a table laid out as cards loses them in some browsers. */}
        <table role="table" className="block w-full text-[15px] @[720px]:table">
          <thead role="rowgroup" className="hidden border-b border-border @[720px]:table-header-group">
            <tr role="row">
              <th role="columnheader" scope="col" className={over ? 'w-[104px]' : 'w-[56px]'}>
                <span className="sr-only">Place</span>
              </th>
              <th role="columnheader" scope="col" className="text-left text-[13px] font-semibold text-muted">
                Team
              </th>
              {COLUMNS.map((c) => {
                const on = sort.key === c.key,
                  Icon = !on ? ChevronsUpDown : sort.high ? ArrowDown : ArrowUp
                return (
                  <th
                    key={c.key}
                    role="columnheader"
                    scope="col"
                    aria-sort={on ? (sort.high ? 'descending' : 'ascending') : 'none'}
                    className="last:pr-2"
                  >
                    <button
                      type="button"
                      disabled={!ready(c.key)}
                      onClick={() => choose(c.key)}
                      className={`tap-target ml-auto flex items-center justify-end gap-1 px-1.5 py-2 text-right text-[13px] font-semibold leading-tight enabled:hover:text-text ${on ? 'text-text' : 'text-muted'}`}
                    >
                      <span className={c.label.includes(' ') ? 'max-w-[52px]' : ''}>{c.label}</span>
                      {ready(c.key) && (
                        <Icon size={13} strokeWidth={on ? 3 : 2} className={on ? '' : 'opacity-60'} aria-hidden />
                      )}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody role="rowgroup" className="block @[720px]:table-row-group">
            {sortRows(rows, sort).map((r) => (
              <tr
                key={r.id}
                role="row"
                className={`grid grid-cols-[minmax(0,43fr)_minmax(0,50fr)_minmax(0,58fr)_minmax(0,42fr)_minmax(0,63fr)] @[340px]:grid-cols-[minmax(0,53fr)_minmax(0,51fr)_minmax(0,60fr)_minmax(0,59fr)_minmax(0,64fr)] gap-x-1 border-b border-border px-2 py-2.5 @[340px]:px-3 last:border-0 @[720px]:table-row ${r.id === mineId ? 'state-bar bg-brand-soft [--state:var(--brand)]' : '@[720px]:hover:bg-surface-2'}`}
              >
                <td role="cell" className="@[720px]:py-2 @[720px]:pl-3">
                  <span className="flex flex-wrap items-center gap-x-1 gap-y-1 @[720px]:flex-nowrap">
                    <span className="display text-[22px] tnum @[720px]:min-w-7">
                      {r.tied ? 'T' : ''}
                      {r.rank}
                    </span>
                    {over && r.rank <= 3 && r.total > 0 && <Trophy place={r.rank} className="w-[30px] @[720px]:w-9" />}
                  </span>
                </td>
                <td role="cell" className="col-span-3 min-w-0 @[720px]:py-1.5">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/l/${slug}/team/${r.id}`}
                      className="tap-target group flex min-w-0 flex-1 items-center gap-2.5"
                    >
                      <Mascot n={r.mascot} className="w-8 @[720px]:w-9" />
                      <span className="min-w-0">
                        <span className="block break-words font-semibold leading-tight group-hover:underline">
                          {r.team_name}
                        </span>
                        <span className="mt-0.5 block break-words text-[13px] leading-tight text-muted">
                          {r.manager_name}
                        </span>
                      </span>
                    </Link>
                    {/* On a wide screen the space is kept for everyone, so the arrows line up. */}
                    <span className="flex shrink-0 empty:hidden @[720px]:w-[58px] @[720px]:empty:flex">
                      <Move r={r} />
                    </span>
                  </div>
                </td>
                {ROUNDS.map(({ round, name }, i) => {
                  const top = started[i] && r.rounds[i] >= cuts[i]
                  return (
                    <td
                      key={round}
                      role="cell"
                      data-top={top || undefined}
                      className={`order-1 mt-2 tnum @[720px]:mt-0 @[720px]:px-1.5 @[720px]:text-right ${top ? 'font-extrabold text-text' : 'text-muted'}`}
                    >
                      {started[i] ? pts(r.rounds[i]) : '–'}
                      <Label>{name}</Label>
                    </td>
                  )
                })}
                <td
                  role="cell"
                  className="order-1 mt-2 tnum text-muted @[720px]:mt-0 @[720px]:px-1.5 @[720px]:text-right"
                >
                  {r.remaining}
                  {r.playing > 0 && (
                    <span className="ml-1 whitespace-nowrap text-[13px] font-semibold text-live">
                      <span aria-hidden>●</span> {r.playing}
                      <span className="sr-only"> playing now</span>
                    </span>
                  )}
                  <Label>Players Left</Label>
                </td>
                <td role="cell" className="text-right @[720px]:pr-3.5">
                  <span className="display text-[23px] tnum">{pts(r.total)}</span>
                  <Label>Total Points</Label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
/** Names a number on a phone, where the column headings are gone. */
const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="mt-0.5 block text-[11px] @[340px]:text-[11.5px] font-normal leading-tight text-muted @[720px]:hidden">
    {children}
  </span>
)
