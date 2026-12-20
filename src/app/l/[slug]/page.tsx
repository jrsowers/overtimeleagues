import Link from 'next/link'
import { Check, Circle } from 'lucide-react'
import { PaymentNotice } from '@/components/payments/payment-notice'
import { Countdown } from '@/components/league/countdown'
import { GamesStrip } from '@/components/league/games-strip'
import { Leaderboard } from '@/components/league/leaderboard'
import { ReplayIntro } from '@/components/league/week-intro'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { Notice, PageHeader } from '@/components/ui/page'
import { SectionHeader, StatTile } from '@/components/ui/primitives'
import { getBoard, getLastSync, getLeague, getRecaps } from '@/lib/data/access'
import { fmtDateTime, money, pts } from '@/lib/format'
import { payouts, prizeSplit } from '@/lib/scoring/standings'
import { anyLive } from '@/lib/season/status'
import { roundName } from '@/lib/season/config'

export default async function Page({ params }: PageProps<'/l/[slug]'>) {
  const { slug } = await params,
    v = await getLeague(slug)
  return v.locked ? <Board slug={slug} /> : <Lobby slug={slug} />
}

const Announcement = ({ text }: { text: string | null }) =>
  text && (
    <div className="mb-6 border-l-4 border-accent bg-surface px-4 py-3">
      <div className="eyebrow mb-1">From the League Manager</div>
      <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{text}</p>
    </div>
  )

async function Board({ slug }: { slug: string }) {
  const v = await getLeague(slug),
    [rows, recaps, sync] = await Promise.all([getBoard(slug), getRecaps(v.league.id), getLastSync()])
  const live = anyLive(v.games),
    pot = v.entries.filter((e) => e.paid).length * v.league.entry_fee_cents,
    barred = v.entries.filter((e) => e.submitted && !e.eligible),
    paid = payouts(rows, pot, v.league.prize_split),
    champs = rows.filter((r) => r.rank === 1),
    demo = slug === 'demo'
  return (
    <>
      <PageHeader
        eyebrow={`${v.league.year} playoffs · ${v.over ? (v.league.finalized_at ? 'Final' : 'Awaiting final check') : roundName(v.round)}`}
        title={v.over && champs.length === 1 ? `${champs[0].team_name} wins` : 'Leaderboard'}
        aside={live ? <LiveRefresh /> : undefined}
      >
        {demo
          ? 'Last year’s playoffs, with real player stats and made-up teams, so you can see how a league plays out.'
          : v.over
            ? `${champs.map((c) => c.team_name).join(' and ')} finished on ${pts(champs[0]?.total)} points.`
            : `Points update during games.${sync ? ` Last checked ${fmtDateTime(sync)}.` : ''}`}
      </PageHeader>
      {demo && (
        <div className="mb-6 flex flex-wrap gap-3">
          <Link href="/l/demo/roster" className="btn">
            Try the roster builder
          </Link>
          {[1, 2, 3, 4].map((r) => (
            <ReplayIntro key={r} round={r}>
              {roundName(r)} intro
            </ReplayIntro>
          ))}
          <ReplayIntro round={3} only="scramble">
            Just the standings scramble
          </ReplayIntro>
        </div>
      )}
      {v.over && !v.league.finalized_at && (
        <div className="mb-5">
          <Notice>
            Scores can still move if the NFL corrects a stat. The League Manager closes the league when they settle.
          </Notice>
        </div>
      )}
      <Announcement text={v.league.announcement} />
      <div className="mb-5 empty:hidden">
        <PaymentNotice slug={slug} v={v} />
      </div>
      <Leaderboard
        slug={slug}
        rows={rows}
        mineId={v.mine?.id ?? null}
        round={v.round}
        over={v.over}
        started={[1, 2, 3, 4].map((r) => v.games.some((g) => g.round === r && g.state !== 'pre'))}
      />
      {barred.length > 0 && (
        <p className="mt-3 text-[14px] text-muted">
          <strong className="text-loss">Not eligible:</strong> {barred.map((e) => e.team_name).join(', ')}. Payment
          wasn’t recorded before kickoff.
        </p>
      )}
      <div className="mt-9 grid gap-9 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <SectionHeader title={`${roundName(v.round)} ${v.round === 4 ? '' : 'games'}`} />
          <GamesStrip games={v.games.filter((g) => g.round === v.round)} />
        </section>
        <div className="space-y-9">
          {pot > 0 && (
            <section>
              <SectionHeader title={`${money(pot)} pot`} />
              <ul className="text-[14.5px]">
                {rows
                  .filter((r) => paid.has(r.id))
                  .map((r) => (
                    <li key={r.id} className="flex justify-between gap-4 border-b border-border py-2">
                      <span>{r.team_name}</span>
                      <span className="tnum font-semibold">{money(paid.get(r.id)!)}</span>
                    </li>
                  ))}
              </ul>
              {!v.over && <p className="mt-2 text-[13px] text-muted">If it ended right now.</p>}
            </section>
          )}
          {recaps[0] && (
            <section>
              <SectionHeader title="Latest recap" />
              <Link
                href={`/l/${slug}/recaps/${recaps[0].round}`}
                className="block rounded-lg border border-border bg-surface p-4 hover:border-border-strong"
              >
                <div className="eyebrow">{roundName(recaps[0].round)}</div>
                <div className="display mt-1.5 text-2xl">{recaps[0].title}</div>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{recaps[0].summary}</p>
              </Link>
            </section>
          )}
        </div>
      </div>
    </>
  )
}

async function Lobby({ slug }: { slug: string }) {
  const v = await getLeague(slug),
    n = v.entries.length,
    pot = n * v.league.entry_fee_cents,
    split = prizeSplit(pot, v.league.prize_split),
    inCount = v.entries.filter((e) => e.submitted).length
  return (
    <>
      <PageHeader
        eyebrow={`${v.league.year} playoffs`}
        title={v.league.name}
        aside={
          v.lockAt && v.open ? (
            <div>
              <div className="eyebrow mb-2">Rosters lock in</div>
              <Countdown to={v.lockAt} />
            </div>
          ) : undefined
        }
      >
        {v.open
          ? `Rosters lock ${fmtDateTime(v.lockAt!)}.`
          : 'Roster building opens as soon as the NFL sets all 14 playoff teams, when the regular season ends.'}
      </PageHeader>
      <Announcement text={v.league.announcement} />
      <div className="mb-8 space-y-2.5">
        <PaymentNotice slug={slug} v={v} />
        {v.mine ? (
          v.open ? (
            v.mine.submitted_at ? (
              <Notice tone="good">
                <strong>Your roster is in.</strong> You can still change it until rosters lock.{' '}
                <Link
                  className="tap-target inline-flex items-center font-semibold underline"
                  href={`/l/${slug}/roster`}
                >
                  Review my roster
                </Link>
              </Notice>
            ) : (
              <Notice tone="warn">
                <strong>You haven’t submitted a roster.</strong> Without one, your team won’t score.{' '}
                <Link
                  className="tap-target inline-flex items-center font-semibold underline"
                  href={`/l/${slug}/roster`}
                >
                  Build my roster
                </Link>
              </Notice>
            )
          ) : (
            <Notice>
              <strong>You’re in.</strong> There’s nothing to do until the teams are set. Want to practice?{' '}
              <Link className="tap-target inline-flex items-center font-semibold underline" href="/l/demo/roster">
                Try the builder with last year’s teams
              </Link>
            </Notice>
          )
        ) : v.isCommissioner ? (
          <Notice>
            You run this league but don’t have a team.{' '}
            <Link
              className="tap-target inline-flex items-center font-semibold underline"
              href={`/join/${v.league.invite_code}`}
            >
              Join as a player
            </Link>
          </Notice>
        ) : null}
      </div>
      <div className="mb-9 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Teams" value={String(n)} />
        {v.open && <StatTile label="Rosters in" value={`${inCount} of ${n}`} />}
        {pot > 0 && (
          <StatTile
            label="Pot"
            value={money(pot)}
            sub={split.length === 1 ? 'Winner takes all' : `Pays ${split.join(' / ')}`}
          />
        )}
      </div>
      <SectionHeader title="Who’s in" />
      {n === 0 ? (
        <p className="text-[14.5px] text-muted">Nobody has joined yet.</p>
      ) : (
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {v.entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 border-b border-border py-2.5">
              <div className="min-w-0">
                <div className="break-words font-semibold">
                  {e.team_name}
                  {e.id === v.mine?.id && <span className="font-normal text-muted"> (you)</span>}
                </div>
                <div className="text-[13px] text-muted">{e.manager_name}</div>
              </div>
              {v.open &&
                (e.submitted ? (
                  <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-win">
                    <Check size={15} />
                    Roster in
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-muted">
                    <Circle size={13} />
                    Not yet
                  </span>
                ))}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
