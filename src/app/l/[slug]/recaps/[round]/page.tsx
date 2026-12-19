import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RecapCover } from '@/components/ui/recap-cover'
import { getLeague, getRecaps } from '@/lib/data/access'
import { pts } from '@/lib/format'
import type { RecapBlock } from '@/lib/recap/generate'
export default async function Page({ params }: PageProps<'/l/[slug]/recaps/[round]'>) {
  const { slug, round } = await params,
    v = await getLeague(slug),
    r = (await getRecaps(v.league.id)).find((x) => String(x.round) === round)
  if (!r) notFound()
  return (
    <article className="mx-auto max-w-2xl">
      <Link
        href={`/l/${slug}/recaps`}
        className="tap-target mb-3 inline-flex items-center text-[14px] text-brand hover:underline"
      >
        All recaps
      </Link>
      <RecapCover round={r.round} size="hero" className="h-44 rounded-lg sm:h-60" />
      <h1 className="display mt-6 text-[40px] sm:text-[54px]">{r.title}</h1>
      {r.commissioner_note && (
        <div className="mt-6 border-l-4 border-accent bg-surface px-5 py-4">
          <div className="eyebrow mb-2">From the commissioner</div>
          <p className="whitespace-pre-wrap text-[16px] leading-relaxed">{r.commissioner_note}</p>
        </div>
      )}
      <div className="mt-6 space-y-5">
        {(r.body as unknown as RecapBlock[]).map((b, i) => (
          <Block key={i} b={b} />
        ))}
      </div>
    </article>
  )
}
function Block({ b }: { b: RecapBlock }) {
  if (b.type === 'heading') return <h2 className="display pt-3 text-[28px]">{b.text}</h2>
  if (b.type === 'stat')
    return (
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="eyebrow">{b.label}</div>
        <div className="display mt-1.5 text-2xl">{b.value}</div>
        {b.note && <p className="mt-1 text-[14.5px] text-muted">{b.note}</p>}
      </div>
    )
  if (b.type === 'table')
    return (
      <table className="w-full text-[14.5px]">
        <thead>
          <tr className="eyebrow border-b border-border text-right">
            <th className="w-9 py-2 text-left">
              <span className="sr-only">Rank</span>
            </th>
            <th className="text-left">Team</th>
            <th className="px-2">Round</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {b.rows.map((r) => (
            <tr key={r.name} className="border-b border-border">
              <td className="display py-2 text-lg tnum">{r.rank}</td>
              <td className="py-2 font-medium leading-tight">{r.name}</td>
              <td className="px-2 text-right tnum text-muted">{pts(r.round)}</td>
              <td className="text-right font-semibold tnum">{pts(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  return <p className="text-[17px] leading-relaxed">{b.text}</p>
}
