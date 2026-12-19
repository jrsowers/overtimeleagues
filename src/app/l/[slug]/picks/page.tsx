import type { Metadata } from 'next'
import { PlayerHeadshot } from '@/components/ui/player-headshot'
import { PageHeader } from '@/components/ui/page'
import { Card, EmptyState } from '@/components/ui/primitives'
import { StatusTag } from '@/components/league/status-tag'
import { getBoard, getLeague } from '@/lib/data/access'
import { pts } from '@/lib/format'
import { popularity } from '@/lib/scoring/board'
import { POSITIONS } from '@/lib/season/config'
export const metadata: Metadata = { title: 'Player picks' }
const NAMES = {
  QB: 'Quarterbacks',
  RB: 'Running backs',
  WR: 'Wide receivers',
  TE: 'Tight ends',
  K: 'Kickers',
  DEF: 'Defenses',
}

export default async function Page({ params }: PageProps<'/l/[slug]/picks'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    board = await getBoard(slug),
    all = popularity(board),
    status = new Map(board.flatMap((r) => r.roster).map((p) => [p.player_id, p.status]))
  return (
    <>
      <PageHeader eyebrow="Who everyone took" title="Player picks">
        {v.locked && 'How many teams picked each player, and what they’ve scored.'}
      </PageHeader>
      {!v.locked ? (
        <Card flush>
          <EmptyState
            title="Picks stay secret until rosters lock."
            hint="Nobody can see them before then, including the commissioner."
          />
        </Card>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-2">
          {POSITIONS.map((pos) => (
            <section key={pos} className="rounded-lg border border-border bg-surface">
              <h2 className="display border-b border-border px-4 py-3 text-xl">{NAMES[pos]}</h2>
              <ul>
                {all
                  .filter((p) => p.position === pos)
                  .map((p) => (
                    <li
                      key={p.player_id}
                      className="flex items-center gap-3 border-b border-border px-4 py-2 last:border-0"
                    >
                      <PlayerHeadshot
                        playerId={p.player_id}
                        name={p.name}
                        team={p.team}
                        position={p.position}
                        size={32}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-[14px] font-semibold leading-tight">
                          {p.name}
                          {!v.over && <StatusTag status={status.get(p.player_id)!} />}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-surface-3">
                            <div className="h-full rounded-full bg-brand" style={{ width: `${p.share * 100}%` }} />
                          </div>
                          <span className="w-16 text-[12.5px] text-muted">
                            {p.count} of {board.length}
                          </span>
                        </div>
                      </div>
                      <span className="display w-12 text-right text-lg tnum">{pts(p.total)}</span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
