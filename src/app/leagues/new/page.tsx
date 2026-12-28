import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CreateLeagueForm } from '@/components/league/create-league-form'
import { Notice, PlainShell } from '@/components/ui/page'
import { getMyLeagues, getOpenSeason, mayCreate, requireViewer } from '@/lib/data/access'
import { AT_RUN_CAP, MAX_JOINED, MAX_RUN } from '@/lib/limits'
export const metadata: Metadata = { title: 'Create a league' }
export default async function Page() {
  const viewer = await requireViewer('/leagues/new')
  if (!(await mayCreate(viewer))) redirect('/start')
  const season = await getOpenSeason(),
    mine = (await getMyLeagues(viewer)).filter((l) => l.year === season?.year)
  return (
    <PlainShell>
      <h1 className="display mb-3 text-[44px]">Create a league</h1>
      {!season ? (
        <Notice tone="warn">The playoffs have started, so new leagues are closed until next season.</Notice>
      ) : mine.filter((l) => l.runs).length >= MAX_RUN ? (
        <Notice tone="warn">{AT_RUN_CAP}</Notice>
      ) : (
        <>
          <p className="mb-6 text-[15px] leading-relaxed text-muted">
            You’ll be the League Manager. You can change any of this, and everything else about the league, until
            rosters lock an hour before the first Wild Card game.
          </p>
          <CreateLeagueForm name={viewer.name ?? ''} canPlay={mine.filter((l) => l.team).length < MAX_JOINED} />
        </>
      )}
    </PlainShell>
  )
}
