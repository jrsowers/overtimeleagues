import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { TeamRoster } from '@/components/league/team-roster'
import { RosterBuilder } from '@/components/roster/roster-builder'
import { SeedsNotice } from '@/components/league/seeds-notice'
import { PaymentNotice } from '@/components/payments/payment-notice'
import { Notice, PageHeader } from '@/components/ui/page'
import { getBoard, getLeague, getMyPicks, getPool, getRoundTotals } from '@/lib/data/access'
import { DEMO_HREF } from '@/lib/demo'
import { TOUR_COOKIE } from '@/lib/tour-cookie'
import type { Pick } from '@/lib/roster/validate'
import type { BuilderPlayer } from '@/components/roster/roster-builder'
export const metadata: Metadata = { title: 'Your Roster' }

export default async function Page({ params }: PageProps<'/l/[slug]/roster'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    year = v.league.year,
    tourSeen = (await cookies()).has(TOUR_COOKIE)
  if (v.season.is_replay && !v.mine) {
    const [pool, totals, board] = await Promise.all([getPool(year), getRoundTotals(year), getBoard(slug)])
    return (
      <>
        <PageHeader eyebrow={`Practice with the ${year} playoffs`} title="Build a roster">
          Pick 16 players with at least one from each of the 14 teams. When it’s legal, we’ll tell you what it would
          have scored. Nothing here is saved.
        </PageHeader>
        <RosterBuilder
          slug={slug}
          year={year}
          mode="practice"
          tourSeen={tourSeen}
          teams={v.teams}
          pool={pool.map((p) => ({ ...p, actual: totals.get(p.player_id) ?? 0 })) as BuilderPlayer[]}
          draft={[]}
          submitted={null}
          lockAt={null}
          field={board.map((b) => b.total)}
        />
      </>
    )
  }
  if (!v.mine)
    return (
      <>
        <PageHeader eyebrow={`Overtime League: ${v.league.name}`} title="Your Roster" />
        <Notice>
          You don’t have a team in this league.
          {v.isCommissioner && !v.locked && (
            <>
              {' '}
              <Link
                className="tap-target inline-flex items-center font-semibold underline"
                href={`/join/${v.league.invite_code}`}
              >
                Join as a player
              </Link>
            </>
          )}
        </Notice>
      </>
    )
  if (v.open) {
    const [pool, submitted] = await Promise.all([getPool(year), v.mine.submitted_at ? getMyPicks(v.mine.id) : null])
    return (
      <>
        <PageHeader eyebrow={`Team: ${v.mine.team_name}`} title="Your Roster">
          Pick 16 players, with at least one from each of the 14 playoff teams and no more than two from any.
        </PageHeader>
        <div className="mb-2.5 empty:hidden">
          <PaymentNotice slug={slug} v={v} />
        </div>
        <RosterBuilder
          slug={slug}
          year={year}
          mode="live"
          tourSeen={tourSeen}
          unpaid={v.league.entry_fee_cents > 0 && !v.mine.paid}
          teams={v.teams}
          pool={pool as BuilderPlayer[]}
          draft={v.mine.draft as unknown as Pick[]}
          submitted={submitted}
          lockAt={v.lockAt}
          injuriesAt={pool
            .map((p) => p.updated_at)
            .sort()
            .at(-1)}
        />
      </>
    )
  }
  if (v.locked && v.mine.submitted_at && v.entries.find((e) => e.id === v.mine!.id)?.eligible)
    return <TeamRoster slug={slug} entryId={v.mine.id} yours />
  return (
    <>
      <PageHeader eyebrow={`Team: ${v.mine.team_name}`} title="Your Roster" />
      {!v.locked && (
        <div className="mb-2.5">
          <SeedsNotice />
        </div>
      )}
      <div className="mb-2.5 empty:hidden">
        <PaymentNotice slug={slug} v={v} />
      </div>
      {v.locked && v.mine.submitted_at ? null : v.locked ? (
        <Notice tone="warn">
          Rosters locked before you submitted one, so this team isn’t scoring. If that’s a mistake, talk to your League
          Manager.
        </Notice>
      ) : (
        <a href={DEMO_HREF} className="btn mt-2.5">
          Try The Roster Builder
        </a>
      )}
    </>
  )
}
