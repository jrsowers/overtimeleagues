import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { RecapArticle } from '@/components/league/recap-article'
import { Notice, PlainShell } from '@/components/ui/page'
import { HOST } from '@/content/host'
import { getLeague, getRecaps } from '@/lib/data/access'
import { DEMO_SLUG } from '@/lib/demo'
export const metadata: Metadata = { title: 'Weekly Update Example' }

/** What automatic updates look like: the demo league's Divisional recap, where the standings first move. */
export default async function Page() {
  const recaps = await getRecaps((await getLeague(DEMO_SLUG)).league),
    r = recaps.find((x) => x.round === 2) ?? recaps[0]
  if (!r) notFound()
  return (
    <PlainShell narrow={false}>
      <article className="mx-auto max-w-2xl">
        <div className="mb-6">
          <Notice>
            <strong>This is an example.</strong> The teams and managers are made up, and the games are from last year’s
            playoffs. {HOST.first} writes your league’s updates about your own teams.
          </Notice>
        </div>
        <RecapArticle r={r} />
      </article>
    </PlainShell>
  )
}
