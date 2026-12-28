import { ChevronDown } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { RecapEmailSwitch } from '@/components/league/recap-email-switch'
import { Byline } from '@/components/ui/byline'
import { RecapCover } from '@/components/ui/recap-cover'
import { HOST } from '@/content/host'
import { PageHeader } from '@/components/ui/page'
import { SectionHeader } from '@/components/ui/primitives'
import { getLeague, getRecaps, getUpdates } from '@/lib/data/access'
import { fmtDate, fmtDateTime } from '@/lib/format'
export async function generateMetadata({ params }: PageProps<'/l/[slug]/recaps'>): Promise<Metadata> {
  const v = await getLeague((await params).slug)
  return { title: v.updates === 'manual' ? 'League Updates' : 'Weekly Recaps' }
}
export default async function Page({ params }: PageProps<'/l/[slug]/recaps'>) {
  const { slug } = await params,
    v = await getLeague(slug),
    [[lead, ...rest], messages] = await Promise.all([getRecaps(v.league), getUpdates(v.league.id)]),
    blitz = v.updates !== 'manual'
  return (
    <>
      {blitz ? (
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
      ) : (
        <PageHeader eyebrow={v.league.name} title="League Updates">
          Messages from your League Manager, newest first.
        </PageHeader>
      )}
      <Messages messages={messages} heading={blitz} />
      {blitz &&
        (!lead ? (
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
        ))}
      {v.mine && (
        <div className="mt-8">
          <RecapEmailSwitch token={v.mine.email_token} on={v.mine.recap_emails} />
        </div>
      )}
    </>
  )
}

function Messages({
  messages,
  heading,
}: {
  messages: Awaited<ReturnType<typeof getUpdates>>
  /** Beside the recaps they need a title of their own, and an empty list says nothing. */ heading: boolean
}) {
  if (!messages.length)
    return heading ? null : (
      <div className="rounded-lg border border-border bg-surface p-6 text-[15px] text-muted">
        Your League Manager hasn’t posted anything yet.
      </div>
    )
  return (
    <section className={heading ? 'mb-8' : ''}>
      {heading && <SectionHeader title="From your League Manager" />}
      <ul className="space-y-3">
        {messages.map((m, i) => (
          <li key={m.id}>
            <details
              open={i === 0}
              className="group rounded-lg border border-border border-l-4 border-l-accent bg-surface"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <span className="min-w-0 break-words text-[17px] font-semibold">{m.subject}</span>
                  <span className="text-[13px] text-muted">
                    {m.author_name && `${m.author_name}, `}
                    {fmtDateTime(m.created_at)}
                  </span>
                </span>
                <ChevronDown size={18} aria-hidden className="shrink-0 text-muted group-open:rotate-180" />
              </summary>
              <p className="whitespace-pre-wrap break-words px-5 pb-5 text-[16px] leading-relaxed">{m.body}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
