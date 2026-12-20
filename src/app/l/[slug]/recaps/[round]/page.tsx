import { HOST } from '@/content/host'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Byline } from '@/components/ui/byline'
import { Rich } from '@/components/ui/rich'
import { TeamLogo } from '@/components/ui/player-headshot'
import { RecapCover } from '@/components/ui/recap-cover'
import { getLeague, getRecaps } from '@/lib/data/access'
import { pts } from '@/lib/format'
import { readBody, type RecapBlock } from '@/lib/recap/blocks'
import { roundName } from '@/lib/season/config'

async function load(params: PageProps<'/l/[slug]/recaps/[round]'>['params']) {
  const { slug, round } = await params,
    v = await getLeague(slug),
    all = await getRecaps(v.league.id),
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
      <Link
        href={`/l/${slug}/recaps`}
        className="tap-target mb-3 inline-flex items-center text-[14px] text-brand hover:underline"
      >
        All recaps
      </Link>
      <RecapCover round={r.round} size="hero" className="h-36 rounded-lg sm:h-52" />
      <h1 className="display mt-6 text-[40px] sm:text-[54px]">{r.title}</h1>
      <div className="mt-4 border-b border-border pb-5">
        <Byline />
      </div>
      {r.commissioner_note && (
        <div className="mt-6 border-l-4 border-accent bg-surface px-5 py-4">
          <div className="eyebrow mb-2">From the League Manager</div>
          <p className="whitespace-pre-wrap break-words text-[16px] leading-relaxed">{r.commissioner_note}</p>
        </div>
      )}
      <div className="mt-6 space-y-5">
        {readBody(r.body).map((b, i) => (
          <Block key={i} b={b} />
        ))}
      </div>
      <Byline variant="card" />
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

function Block({ b }: { b: RecapBlock }) {
  switch (b.type) {
    case 'heading':
      return <h2 className="display pt-4 text-[30px]">{b.text}</h2>
    case 'quote':
      return (
        <blockquote className="display border-y-2 border-accent py-5 text-[30px] italic leading-[1.05] sm:text-[38px]">
          “<Rich text={b.text} />”
        </blockquote>
      )
    case 'list': {
      const List = b.ordered ? 'ol' : 'ul'
      return (
        <List
          className={`space-y-2 pl-6 text-[17.5px] leading-[1.6] marker:text-accent-text ${b.ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {b.items.map((t, i) => (
            <li key={i} className="pl-1">
              <Rich text={t} />
            </li>
          ))}
        </List>
      )
    }
    case 'stat':
      return (
        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <div className="text-[14px] font-semibold text-accent-text">{b.label}</div>
          <div className="display mt-1 text-[26px]">{b.value}</div>
          {b.note && (
            <p className="mt-1.5 text-[16px] leading-relaxed">
              <Rich text={b.note} />
            </p>
          )}
        </div>
      )
    case 'call':
      return (
        <div className="rounded-lg bg-[#0c1a35] p-5 text-white sm:p-6">
          <h2 className="display text-[26px] text-[#ff9a52]">{HOST.first}’s Lock of the Century</h2>
          <p className="mt-2 text-[17px] leading-relaxed">
            <Rich text={b.text} />
          </p>
        </div>
      )
    case 'games':
      return (
        <ul className="grid gap-2 sm:grid-cols-2">
          {b.games.map((g) => (
            <li key={`${g.away}${g.home}`} className="rounded-lg border border-border bg-surface px-4 py-2.5">
              {[[g.away, g.away_score, g.home_score] as const, [g.home, g.home_score, g.away_score] as const].map(
                ([team, score, other]) => (
                  <div
                    key={team}
                    className={`flex items-center gap-2.5 py-0.5 ${score > other ? 'font-semibold' : 'text-muted'}`}
                  >
                    <TeamLogo team={team} size={22} />
                    <span className="flex-1 text-[15px]">{team}</span>
                    <span className="display text-[22px] tnum">{score}</span>
                  </div>
                ),
              )}
              <div className="text-right text-[12px] text-muted">Final{g.ot && ', overtime'}</div>
            </li>
          ))}
        </ul>
      )
    case 'table':
      return (
        <table className="w-full text-[14.5px]">
          <thead>
            <tr className="border-b border-border text-right text-[13px] text-muted">
              <th className="w-14 py-2 text-left font-medium">Place</th>
              <th className="text-left font-medium">Team</th>
              <th className="px-2 font-medium">Round</th>
              <th className="font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r) => (
              <tr key={r.name} className="border-b border-border">
                <td className="py-2">
                  <span className="flex items-center gap-1.5">
                    <span className="display text-lg tnum">{r.rank}</span>
                    {!!r.move && (
                      <span
                        className={`flex items-center text-[12px] font-semibold tnum ${r.move > 0 ? 'text-win' : 'text-loss'}`}
                      >
                        {r.move > 0 ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />}
                        <span className="sr-only">{r.move > 0 ? 'up' : 'down'}</span>
                        {Math.abs(r.move)}
                      </span>
                    )}
                  </span>
                </td>
                <td className="py-2 leading-tight">
                  <div className="break-words font-medium">{r.name}</div>
                  <div className="text-[13px] text-muted">{r.manager}</div>
                </td>
                <td className="px-2 text-right tnum text-muted">{pts(r.round)}</td>
                <td className="text-right font-semibold tnum">{pts(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )
    default:
      return (
        <p className="text-[17.5px] leading-[1.65]">
          <Rich text={b.text} />
        </p>
      )
  }
}
