import type { Metadata } from 'next'
import { RulesContent } from '@/components/league/rules-content'
import { PageHeader } from '@/components/ui/page'
import { getLeague } from '@/lib/data/access'
export const metadata: Metadata = { title: 'Rules & Scoring' }
export default async function Page({ params }: PageProps<'/l/[slug]/rules'>) {
  const v = await getLeague((await params).slug)
  return (
    <>
      <PageHeader eyebrow={`Overtime League: ${v.league.name}`} title="Rules & Scoring" />
      <RulesContent split={v.league.prize_split} />
    </>
  )
}
