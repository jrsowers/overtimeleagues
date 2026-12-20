import { notFound } from 'next/navigation'
import { RosterBuilder, type BuilderPlayer } from '@/components/roster/roster-builder'
import { PageHeader } from '@/components/ui/page'
import { getLeague, getMyPicks, getPool } from '@/lib/data/access'
export default async function Page({ params }: PageProps<'/l/[slug]/settings/roster/[entry]'>) {
  const { slug, entry } = await params,
    v = await getLeague(slug),
    e = v.entries.find((x) => x.id === entry)
  if (!v.isCommissioner || !v.locked || v.league.finalized_at || !e) notFound()
  const [pool, picks] = await Promise.all([getPool(v.league.year), getMyPicks(e.id)])
  return (
    <>
      <PageHeader eyebrow="League Manager correction" title={e.team_name}>
        Use this only to fix a genuine mistake. The change takes effect at once and is recorded in the league log.
      </PageHeader>
      <RosterBuilder
        year={v.league.year}
        slug={slug}
        mode="override"
        entryId={e.id}
        teams={v.teams}
        pool={pool as BuilderPlayer[]}
        draft={picks}
        submitted={picks}
        lockAt={null}
      />
    </>
  )
}
