import type { Metadata } from 'next'
import { CreateLeagueForm } from '@/components/league/create-league-form'
import { Notice, PlainShell } from '@/components/ui/page'
import { getOpenSeason, requireViewer } from '@/lib/data/access'
export const metadata: Metadata = { title: 'Create a league' }
export default async function Page() {
  const viewer = await requireViewer('/leagues/new'),
    season = await getOpenSeason()
  return (
    <PlainShell>
      <h1 className="display mb-3 text-[44px]">Create a league</h1>
      {!viewer.canCreate ? (
        <Notice tone="warn">Your account can’t create leagues.</Notice>
      ) : !season ? (
        <Notice tone="warn">The playoffs have started, so new leagues are closed until next season.</Notice>
      ) : (
        <>
          <p className="mb-6 text-[15px] leading-relaxed text-muted">
            You’ll be the League Manager. You can change any of this, and everything else about the league, until
            rosters lock an hour before the first Wild Card game.
          </p>
          <CreateLeagueForm name={viewer.name ?? ''} />
        </>
      )}
    </PlainShell>
  )
}
