import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { RecapArticle } from '@/components/league/recap-article'
import { getLeague, getRecaps } from '@/lib/data/access'
import { roundName } from '@/lib/season/config'

async function load(params: PageProps<'/l/[slug]/recaps/[round]'>['params']) {
  const { slug, round } = await params,
    v = await getLeague(slug),
    all = await getRecaps(v.league),
    r = all.find((x) => String(x.round) === round)
  if (!r) notFound()
  return { slug, r, next: all.find((x) => x.round === r.round + 1), prev: all.find((x) => x.round === r.round - 1) }
}
export async function generateMetadata({ params }: PageProps<'/l/[slug]/recaps/[round]'>): Promise<Metadata> {
  const { r } = await load(params)
  return { title: r.title, description: r.summary }
}
export default async function Page({ params }: PageProps<'/l/[slug]/recaps/[round]'>) {
  const { slug, r, next, prev } = await load(params)
  return (
    <article className="mx-auto max-w-2xl">
      <Link href={`/l/${slug}/recaps`} className="btn mb-4">
        <ArrowLeft size={18} strokeWidth={2.5} aria-hidden />
        All Recaps
      </Link>
      <RecapArticle r={r} />
      <nav aria-label="More recaps" className="mt-6 flex flex-wrap justify-between gap-3">
        {prev && (
          <Link className="btn btn-quiet" href={`/l/${slug}/recaps/${prev.round}`}>
            {roundName(prev.round)} recap
          </Link>
        )}
        {next && (
          <Link className="btn btn-quiet ml-auto" href={`/l/${slug}/recaps/${next.round}`}>
            {roundName(next.round)} recap
          </Link>
        )}
      </nav>
    </article>
  )
}
