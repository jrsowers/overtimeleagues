import { SideNav } from '@/components/navigation/side-nav'
import { WeekIntro, type IntroFact } from '@/components/league/week-intro'
import { getBoard, getLeague, getMyLeagues } from '@/lib/data/access'
import { pts } from '@/lib/format'
import { scrambleRows } from '@/lib/shuffle/choreograph'
import { ordinal } from '@/lib/recap/generate'

export async function generateMetadata({ params }: LayoutProps<'/l/[slug]'>) {
  const v = await getLeague((await params).slug)
  return {
    title: { default: v.league.name, template: `%s · ${v.league.name}` },
    robots: v.league.visibility === 'public' ? undefined : { index: false },
  }
}

export default async function Layout({ children, params }: LayoutProps<'/l/[slug]'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    board = await getBoard(slug),
    leagues = v.viewer ? await getMyLeagues(v.viewer) : [],
    mine = board.find((r) => r.id === v.mine?.id),
    leader = board[0]
  const facts: IntroFact[] = mine
    ? [
        { value: `${mine.remaining}/16`, label: 'still alive' },
        ...(v.round > 1
          ? [
              { value: ordinal(mine.rank), label: 'place' },
              {
                value: mine.rank === 1 ? pts(mine.total) : `−${pts(leader.total - mine.total)}`,
                label: mine.rank === 1 ? 'points' : 'off the lead',
              },
            ]
          : []),
      ]
    : board.length
      ? [
          { value: String(board.length), label: 'teams' },
          ...(v.round > 1 ? [{ value: pts(leader.total), label: 'to beat' }] : []),
        ]
      : []
  // The demo can replay every round. A live league only ever needs the one it is in.
  const rounds = v.over ? [2, 3, 4] : [v.round]
  return (
    <>
      <SideNav
        slug={slug}
        leagueName={v.league.name}
        manages={v.isCommissioner}
        settings={v.isCommissioner || v.previewSettings}
        blitz={v.updates !== 'manual'}
        signedIn={v.viewer !== null}
        leagues={leagues.map((l) => ({ slug: l.slug, name: l.name, team: l.team }))}
      />
      <main className="min-h-dvh px-4 pb-16 pt-[calc(76px+env(safe-area-inset-top))] sm:px-6 lg:pl-[calc(14rem+1.5rem)] lg:pt-7">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <WeekIntro
        slug={slug}
        round={v.round}
        facts={facts}
        auto={v.locked && !v.over}
        scrambles={Object.fromEntries(rounds.map((r) => [r, scrambleRows(board, r, v.mine?.id ?? null)]))}
      />
    </>
  )
}
