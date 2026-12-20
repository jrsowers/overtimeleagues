import type { Metadata } from 'next'
import Link from 'next/link'
import { RecapEmailSwitch } from '@/components/league/recap-email-switch'
import { Byline } from '@/components/ui/byline'
import { RecapCover } from '@/components/ui/recap-cover'
import { HOST } from '@/content/host'
import { getLeague, getRecaps } from '@/lib/data/access'
import { fmtDate } from '@/lib/format'
export const metadata: Metadata = { title: 'Weekly Recaps' }
export default async function Page({ params }: PageProps<'/l/[slug]/recaps'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    [lead, ...rest] = await getRecaps(v.league.id)
  return (
    <>
      <header className="relative mb-7 overflow-hidden rounded-lg bg-[#0c1a35] text-white">
        {/* The picture keeps its left half dark and empty for these words. Phones stack the two. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HOST.desk}
          alt={`${HOST.name} at his mahogany desk, grinning and pointing at you`}
          width={1800}
          height={755}
          className="h-52 w-full object-cover object-[92%_40%] sm:absolute sm:inset-0 sm:h-full sm:object-[100%_45%]"
        />
        <div className="relative p-5 sm:max-w-[54%] sm:py-12 sm:pl-8 lg:py-16">
          <div className="text-[14px] font-medium text-[#b9c8e4]">Weekly Recaps with {HOST.name}</div>
          <h1 className="display mt-1.5 text-[40px] leading-[0.95] sm:text-[50px] lg:text-[64px]">{HOST.greeting}</h1>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-[#dbe4f5]">
            Every round, every blown pick and every name, read aloud by a man who is paid by the tooth.
          </p>
        </div>
      </header>
      {!lead ? (
        <div className="rounded-lg border border-border bg-surface p-6">
          <h2 className="display text-2xl">{HOST.first} is still in hair and makeup</h2>
          <p className="mt-2 text-[15px] text-muted">
            His first recap arrives the morning after Wild Card weekend ends.
          </p>
        </div>
      ) : (
        <>
          <Link
            href={`/l/${slug}/recaps/${lead.round}`}
            className="group mb-6 block overflow-hidden rounded-lg border border-border bg-surface"
          >
            <RecapCover round={lead.round} size="hero" className="h-36 sm:h-52" />
            <div className="p-5 sm:p-6">
              {slug !== 'demo' && <div className="text-[13px] text-muted">{fmtDate(lead.published_at)}</div>}
              <h2 className="display mt-1 text-[32px] sm:text-[40px]">{lead.title}</h2>
              <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">{lead.summary}</p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <Byline />
                <span className="btn group-hover:bg-brand-hover">Read the recap</span>
              </div>
            </div>
          </Link>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((r) => (
              <Link
                key={r.id}
                href={`/l/${slug}/recaps/${r.round}`}
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface hover:border-border-strong"
              >
                <RecapCover round={r.round} className="h-32 shrink-0" />
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="display text-[24px]">{r.title}</h2>
                  <p className="mb-4 mt-2 text-[14px] leading-relaxed text-muted">{r.summary}</p>
                  <div className="mt-auto">
                    <Byline variant="compact" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
      {v.mine && (
        <div className="mt-8">
          <RecapEmailSwitch token={v.mine.email_token} on={v.mine.recap_emails} />
        </div>
      )}
    </>
  )
}
