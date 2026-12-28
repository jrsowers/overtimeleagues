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
import { getBoard, getLastSync, getLeague } from '@/lib/data/access'
import { fmtDateTime, money, pts } from '@/lib/format'
import { prizeSplit } from '@/lib/scoring/standings'
import { leaderRow } from '@/lib/scoring/leaderboard'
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
    [rows, sync] = await Promise.all([getBoard(slug), getLastSync()])
  const live = anyLive(v.games),
    late = v.entries.filter((e) => e.submitted && e.paidLate),
    barred = v.entries.filter((e) => e.submitted && !e.eligible),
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
      <GamesStrip round={v.round} games={v.games.filter((g) => g.round === v.round)} />
      <Leaderboard
        slug={slug}
        rows={rows.map(leaderRow)}
        mineId={v.mine?.id ?? null}
        over={v.over}
        started={[1, 2, 3, 4].map((r) => v.games.some((g) => g.round === r && g.state !== 'pre'))}
      />
      {barred.length > 0 && (
        <p className="mt-3 text-[14px] text-muted">
          <strong className="text-loss">Not eligible:</strong> {barred.map((e) => e.team_name).join(', ')}. Payment
          wasn’t recorded before kickoff.
        </p>
      )}
      {late.length > 0 && (
        <p className="mt-3 text-[14px] text-muted">
          <strong className="text-text">Payment recorded after kickoff:</strong>{' '}
          {late.map((e) => e.team_name).join(', ')}. The League Manager confirmed it arrived in time.
        </p>
      )}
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
        {v.isCommissioner && !v.asSuperAdmin && (
          <Notice>
            <strong>You’re the League Manager.</strong> You can invite people and change any setting until rosters lock.{' '}
            <Link className="tap-target inline-flex items-center font-semibold underline" href={`/l/${slug}/settings`}>
              Invite people
            </Link>
          </Notice>
        )}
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
            You don’t have a team in this league yet.{' '}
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
