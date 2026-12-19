import { notFound } from 'next/navigation'
import { TeamRoster } from '@/components/league/team-roster'
import { getLeague } from '@/lib/data/access'
export default async function Page({ params }: PageProps<'/l/[slug]/team/[entry]'>) {
  const { slug, entry } = await params,
    v = await getLeague(slug)
  if (!v.locked) notFound()
  return <TeamRoster slug={slug} entryId={entry} />
}
