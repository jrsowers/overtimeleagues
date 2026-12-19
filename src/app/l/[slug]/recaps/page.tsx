import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/ui/page'
import { Card, EmptyState } from '@/components/ui/primitives'
import { RecapCover } from '@/components/ui/recap-cover'
import { getLeague, getRecaps } from '@/lib/data/access'
import { fmtDate } from '@/lib/format'
export const metadata: Metadata = { title: 'Weekly recaps' }
export default async function Page({ params }: PageProps<'/l/[slug]/recaps'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    [lead, ...rest] = await getRecaps(v.league.id)
  return (
    <>
      <PageHeader eyebrow="Weekly recaps" title="The post-game">
        Who climbed, who carried them and who’s still standing.
      </PageHeader>
      {!lead ? (
        <Card flush>
          <EmptyState title="No recaps yet." hint="The first one arrives the morning after Wild Card weekend ends." />
        </Card>
      ) : (
        <>
          <Link
            href={`/l/${slug}/recaps/${lead.round}`}
            className="group mb-6 block overflow-hidden rounded-lg border border-border bg-surface"
          >
            <RecapCover round={lead.round} size="hero" className="h-44 sm:h-60" />
            <div className="p-5 sm:p-6">
              {slug !== 'demo' && <div className="text-[13px] text-muted">{fmtDate(lead.published_at)}</div>}
              <h2 className="display mt-1 text-[32px] sm:text-[40px]">{lead.title}</h2>
              <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">{lead.summary}</p>
              <span className="btn mt-4 group-hover:bg-brand-hover">Read the recap</span>
            </div>
          </Link>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((r) => (
              <Link
                key={r.id}
                href={`/l/${slug}/recaps/${r.round}`}
                className="overflow-hidden rounded-lg border border-border bg-surface hover:border-border-strong"
              >
                <RecapCover round={r.round} className="h-32" />
                <div className="p-4">
                  <h2 className="display text-[22px]">{r.title}</h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">{r.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  )
}
