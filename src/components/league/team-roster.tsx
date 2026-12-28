import { notFound } from 'next/navigation'
import { PlayerHeadshot } from '@/components/ui/player-headshot'
import { PageHeader } from '@/components/ui/page'
import { InjuryTag } from '@/components/ui/injury-tag'
import { SectionHeader, StatTile } from '@/components/ui/primitives'
import { StatusTag } from './status-tag'
import { getAdjustments, getBoard, getLeague, getStatLines } from '@/lib/data/access'
import { pts } from '@/lib/format'
import { ordinal } from '@/lib/recap/generate'
import { ROUNDS, roundName } from '@/lib/season/config'
import { scoreLines, type Stats } from '@/lib/scoring/rules'

const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
/** One team's 16 players, round by round, with the arithmetic behind every score. */
export async function TeamRoster({ slug, entryId, yours }: { slug: string; entryId: string; yours?: boolean }) {
  const v = await getLeague(slug),
    row = (await getBoard(slug)).find((r) => r.id === entryId)
  if (!row) notFound()
  const [stats, adjustments] = await Promise.all([
    getStatLines(
      v.league.year,
      row.roster.map((p) => p.player_id),
    ),
    getAdjustments(entryId),
  ])
  return (
    <>
      <PageHeader
        eyebrow={yours ? `Team: ${row.team_name}` : row.manager_name}
        title={yours ? 'Your Roster' : row.team_name}
      />
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label="Place"
          value={`${row.tied ? 'T-' : ''}${ordinal(row.rank)}`}
          sub={
            row.decidedBy === 'super-bowl-score'
              ? 'Split by Super Bowl score'
              : row.decidedBy === 'super-bowl-players'
                ? 'Split by Super Bowl players'
                : undefined
          }
        />
        <StatTile label="Total" value={pts(row.total)} />
        <StatTile label={roundName(v.round)} value={pts(row.rounds[v.round - 1])} />
        {v.over ? (
          <StatTile label="In the Super Bowl" value={`${row.superBowlActive} of 16`} />
        ) : (
          <StatTile label="Still alive" value={`${row.remaining} of 16`} />
        )}
      </div>
      <SectionHeader title="Roster" />
      <p className="mb-3 text-[13.5px] text-muted">Open a player to see how their points add up.</p>
      <ul className="overflow-hidden rounded-lg border border-border bg-surface">
        {row.roster.map((p) => {
          const mine = stats.filter((s) => s.player_id === p.player_id).sort((a, b) => a.round - b.round)
          return (
            <li key={p.slot} className="border-b border-border last:border-0">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2 hover:bg-surface-2 sm:px-4">
                  <span className="eyebrow w-7 shrink-0">{p.position}</span>
                  <PlayerHeadshot playerId={p.player_id} name={p.name} team={p.team} position={p.position} />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block font-semibold leading-tight ${p.status === 'eliminated' && !v.over ? 'text-muted' : ''}`}
                    >
                      {p.name}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
                      {p.team}
                      {!v.over && <StatusTag status={p.status} />}
                      {!v.over && <InjuryTag status={p.injury} />}
                    </span>
                  </span>
                  <span className="hidden gap-1 sm:flex">
                    {ROUNDS.map((r) => (
                      <span key={r.round} className="w-14 text-right">
                        <span className="eyebrow block">{r.short}</span>
                        <span className="tnum text-[14px] text-muted">{pts(p.rounds[r.round - 1])}</span>
                      </span>
                    ))}
                  </span>
                  <span className="display w-14 shrink-0 text-right text-xl tnum">{pts(p.total)}</span>
                </summary>
                <div className="space-y-3 border-t border-border bg-surface-2 px-4 py-3 text-[13.5px]">
                  {mine.length === 0 ? (
                    <p className="text-muted">No points yet.</p>
                  ) : (
                    mine.map((s) => (
                      <div key={s.round}>
                        <div className="flex justify-between font-semibold">
                          <span>{roundName(s.round)}</span>
                          <span className="tnum">{pts(s.points)}</span>
                        </div>
                        {scoreLines(p.position, s.stats as Stats).map((l) => (
                          <div key={l.label} className="flex justify-between gap-4 text-muted">
                            <span>
                              {l.label}
                              {l.label.includes('allowed') || l.label === 'Shutout' ? '' : `: ${qty(l.qty)}`}
                            </span>
                            <span className="tnum">
                              {l.points > 0 ? '+' : ''}
                              {l.points.toFixed(2)}
                            </span>
                          </div>
                        ))}
                        {!s.appeared && <p className="text-muted">Did not play.</p>}
                      </div>
                    ))
                  )}
                </div>
              </details>
            </li>
          )
        })}
      </ul>
      {adjustments.length > 0 && (
        <section className="mt-8">
          <SectionHeader title="Score corrections" />
          <ul>
            {adjustments.map((a) => (
              <li key={a.id} className="flex justify-between gap-4 border-b border-border py-2 text-[14.5px]">
                <span>
                  {roundName(a.round)}: {a.reason}
                </span>
                <span className="tnum font-semibold">
                  {a.points > 0 ? '+' : ''}
                  {a.points}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
