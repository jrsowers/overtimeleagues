'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, RotateCcw, Search, Undo2, X } from 'lucide-react'
import { saveRoster } from '@/app/actions'
import { PlayerHeadshot, TeamLogo } from '@/components/ui/player-headshot'
import { Notice } from '@/components/ui/page'
import { Tag } from '@/components/ui/primitives'
import { countStep } from '@/components/visit-counter'
import { fmtDateTime, pts } from '@/lib/format'
import { SEASON_COLUMNS } from '@/lib/scoring/season'
import { checkRoster, openSlot, rosterTodo, type Pick, type PoolPlayer } from '@/lib/roster/validate'
import {
  MAX_PER_TEAM,
  PLAYOFF_TEAM_COUNT,
  POSITIONS,
  ROSTER_SHAPE,
  ROSTER_SIZE,
  SLOTS,
  slotPosition,
  type Position,
} from '@/lib/season/config'
import { InjuryTag } from '@/components/ui/injury-tag'
import { BuilderTourStop, TourInvite } from './builder-tour'
import { RosterCheck } from './roster-check'
import { useBuilderTour } from './use-builder-tour'
import { TeamFilter } from './team-filter'
import { TeamTracker } from './team-tracker'

export interface BuilderPlayer extends PoolPlayer {
  injury_status: string | null
  season_points: number
  /** Regular season games, and a value for each of SEASON_COLUMNS[position]. */ games: number
  line: string[]
  /** Practice mode only: what they went on to score. */ actual?: number
}
export interface BuilderTeam {
  team: string
  name: string
  nickname: string
  conference: string
  seed: number
  has_bye: boolean
}
interface Props {
  slug: string
  year: number
  mode: 'live' | 'practice'
  /** Blitz's tour has already opened by itself in this browser. */ tourSeen: boolean
  teams: BuilderTeam[]
  pool: BuilderPlayer[]
  draft: Pick[]
  submitted: Pick[] | null
  lockAt: string | null
  /** Practice mode: totals to compare against. */ field?: number[]
  /** When the injury statuses were last fetched. */ injuriesAt?: string | null
  /** A submitted roster is not a counting one until the entry fee is recorded. */ unpaid?: boolean
}
const PAGE = 40,
  DRAFT_DELAY = 900
const sameRoster = (a: Pick[], b: Pick[]) =>
  a.length === b.length &&
  a
    .map((p) => p.player_id)
    .sort()
    .join() ===
    b
      .map((p) => p.player_id)
      .sort()
      .join()

export function RosterBuilder({
  slug,
  year,
  mode,
  tourSeen,
  teams,
  pool,
  draft,
  submitted: initialSubmitted,
  lockAt,
  field,
  unpaid,
  injuriesAt,
}: Props) {
  const router = useRouter()
  const [picks, setPicks] = useState(draft),
    [submitted, setSubmitted] = useState(initialSubmitted)
  const [position, setPosition] = useState<Position | 'ALL'>('QB'),
    [team, setTeam] = useState<string | null>(null),
    [query, setQuery] = useState(''),
    [needOnly, setNeedOnly] = useState(false),
    [limit, setLimit] = useState(PAGE)
  const [view, setView] = useState<'players' | 'roster'>('players'),
    [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'submitting' | 'done'>('idle'),
    [error, setError] = useState<string | null>(null),
    [cleared, setCleared] = useState<Pick[] | null>(null),
    [checking, setChecking] = useState(false)
  const finder = useRef<HTMLElement>(null)
  const players = useMemo(() => new Map(pool.map((p) => [p.player_id, p])), [pool]),
    teamInfo = useMemo(() => new Map(teams.map((t) => [t.team, t])), [teams])
  const check = checkRoster(picks, players, teams),
    counts = new Map(check.teams.map((t) => [t.team, t]))
  const chosen = new Set(picks.map((p) => p.player_id)),
    busy = status === 'submitting'

  // Drafts save themselves. One request at a time, newest last, so an old draft can never land on top of a newer one.
  const timer = useRef(0),
    waiting = useRef<Pick[] | null>(null),
    queue = useRef<Promise<unknown>>(Promise.resolve())
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    const next = waiting.current
    waiting.current = null
    if (next)
      queue.current = queue.current.then(async () => {
        const r = await saveRoster(slug, next, false).catch(() => ({
          ok: false,
          error: 'Your draft isn’t saving. Check your connection.',
        }))
        if (r.ok) {
          setError(null)
          setStatus((s) => (s === 'saving' ? 'saved' : s))
        } else {
          setError(r.error ?? null)
          setStatus('idle')
        }
      })
    return queue.current
  }, [slug])
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      void flush()
    }
  }, [flush])
  const change = (next: Pick[]) => {
    setPicks(next)
    setCleared(null)
    setError(null)
    // The tour's roster isn't anybody's, so it's never saved.
    if (mode !== 'live' || tour.step) {
      setStatus('idle')
      return
    }
    setStatus('saving')
    waiting.current = next
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), DRAFT_DELAY)
  }
  const tour = useBuilderTour({
    live: mode === 'live',
    seen: tourSeen,
    settle: () => void flush(),
    ui: { picks, position, team, query, needOnly, view, checking },
    apply: (u) => {
      setPicks(u.picks)
      setPosition(u.position)
      setTeam(u.team)
      setQuery(u.query)
      setNeedOnly(u.needOnly)
      setView(u.view)
      setChecking(u.checking)
      setCleared(null)
      setLimit(PAGE)
    },
    pool,
    players,
    teams,
  })
  // What's theirs, whatever the tour has on the page.
  const changed = submitted !== null && !sameRoster(tour.mine ?? picks, submitted),
    sent = !tour.step && submitted !== null && !changed
  const add = (p: BuilderPlayer) => {
    if (tour.refuses('add', p)) return
    const slot = openSlot(p.position, picks)
    if (slot && !chosen.has(p.player_id)) change([...picks, { slot, player_id: p.player_id }])
  }
  const remove = (id: string) => {
    if (!tour.refuses('remove', players.get(id) ?? null)) change(picks.filter((p) => p.player_id !== id))
  }
  const clear = () => {
    if (tour.refuses('clear')) return
    change([])
    setCleared(picks)
  }
  const submit = async () => {
    if (!check.valid || mode === 'practice' || tour.step) {
      if (check.valid && mode === 'practice' && !tour.step) countStep('score')
      setChecking(true)
      return
    }
    setStatus('submitting')
    setError(null)
    waiting.current = null
    window.clearTimeout(timer.current)
    await queue.current
    const r = await saveRoster(slug, picks, true).catch(() => ({
      ok: false,
      error: 'We couldn’t reach the server. Your roster was not submitted.',
    }))
    if (r.ok) {
      setSubmitted(picks)
      setStatus('done')
      router.refresh()
    } else {
      setStatus('idle')
      setError(r.error ?? 'Your roster was not submitted.')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const q = query.trim().toLowerCase()
  const list = pool
    .filter(
      (p) =>
        (position === 'ALL' || p.position === position) &&
        (!team || p.team === team) &&
        (!needOnly || counts.get(p.team)?.state === 'missing') &&
        (!q ||
          p.full_name.toLowerCase().includes(q) ||
          p.team.toLowerCase() === q ||
          teamInfo.get(p.team)?.name.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.season_points - a.season_points)
  const pick = (set: () => void) => {
    set()
    setLimit(PAGE)
  }
  /** Straight from something left to do, to the players who would fix it. */
  const show = (p: Position | 'ALL', t: string | null) => {
    pick(() => {
      setPosition(p)
      setTeam(t)
      setQuery('')
      setNeedOnly(false)
      setView('players')
    })
    setChecking(false)
    if (tour.step) return
    // After the window closes, which puts the focus and the page back where they were.
    window.setTimeout(() => finder.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }
  const score =
    mode === 'practice'
      ? picks.reduce((t, p) => t + Math.round((players.get(p.player_id)?.actual ?? 0) * 100), 0) / 100
      : 0
  const covered = check.teams.filter((t) => t.count > 0).length,
    over = check.teams.filter((t) => t.state === 'over')

  return (
    <div>
      <div className="mb-5 space-y-2.5">
        {error && <Notice tone="error">{error}</Notice>}
        {mode === 'live' &&
          (submitted === null ? (
            <Notice tone="warn">
              <strong>Not submitted yet.</strong> Your picks save as a draft, but only a submitted roster scores.
            </Notice>
          ) : changed ? (
            <Notice tone="warn">
              <strong>You have changes you haven’t submitted.</strong> Your last submitted roster still counts until you
              do.{' '}
              <button
                type="button"
                className="tap-target font-semibold underline"
                disabled={busy}
                onClick={() => change(submitted)}
              >
                Go back to it
              </button>
            </Notice>
          ) : (
            <Notice tone={unpaid ? 'warn' : 'good'}>
              <strong>Your roster is in.</strong> {unpaid && 'It counts once your entry fee is recorded. '}
              {lockAt && `You can change it until ${fmtDateTime(lockAt)}.`}
            </Notice>
          ))}
      </div>

      {(mode === 'practice' || submitted === null) && <TourInvite onStart={tour.start} disabled={busy} />}
      <section aria-label="Playoff teams" data-tour="teams" className="mb-6">
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <h2 className="display text-2xl">Cover every team</h2>
          <span className="text-[14px] font-semibold tnum">
            {covered} of {PLAYOFF_TEAM_COUNT}
          </span>
        </div>
        <TeamTracker
          teams={check.teams}
          conferences={teamInfo}
          selected={team}
          onSelect={(t) =>
            pick(() => {
              setTeam(t)
              if (t) {
                setPosition('ALL')
                setView('players')
              }
            })
          }
        />
      </section>

      <div role="group" aria-label="View" className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-surface-3 p-1 lg:hidden">
        {(['players', 'roster'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={`tap-target rounded-md text-[14px] font-semibold ${view === v ? 'bg-surface' : 'text-muted'}`}
          >
            {v === 'players' ? 'Players' : `Your roster ${check.filled}/${ROSTER_SIZE}`}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section
          ref={finder}
          aria-label="Available players"
          className={`scroll-mt-20 lg:scroll-mt-5 ${view === 'players' ? '' : 'max-lg:hidden'}`}
        >
          <div className="mb-3 space-y-2.5">
            <div className="eyebrow" aria-hidden>
              Position
            </div>
            <div role="group" aria-label="Position" data-tour="positions" className="flex flex-wrap gap-1.5">
              {(['ALL', ...POSITIONS] as const).map((p) => {
                const c = check.positions.find((x) => x.position === p)
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={position === p}
                    onClick={() => pick(() => setPosition(p))}
                    className={`tap-target rounded-md border px-2.5 text-[13px] font-semibold ${position === p ? 'border-brand bg-brand text-brand-ink' : 'border-border-strong bg-surface hover:bg-surface-2'}`}
                  >
                    {p === 'ALL' ? 'All' : p}
                    {c && ' '}
                    {c && (
                      <span className="ml-0.5 font-normal tnum opacity-80">
                        {c.count}/{c.need}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <div className="eyebrow pt-1" aria-hidden>
              Team
            </div>
            <div data-tour="team-filter">
              <TeamFilter teams={teams} selected={team} onSelect={(t) => pick(() => setTeam(t))} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <label data-tour="search" className="relative min-w-[200px] flex-1">
                <span className="sr-only">Search players</span>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  className="field !pl-9"
                  type="search"
                  placeholder="Search by player or team"
                  value={query}
                  onChange={(e) => pick(() => setQuery(e.target.value))}
                />
              </label>
              <label data-tour="need" className="tap-target flex cursor-pointer items-center gap-2 text-[14px]">
                <input
                  type="checkbox"
                  className="size-[18px] accent-[var(--brand)]"
                  checked={needOnly}
                  onChange={(e) => pick(() => setNeedOnly(e.target.checked))}
                />
                Only teams I still need
              </label>
            </div>
          </div>
          <p className="mb-2 text-[13px] text-muted">
            Stats are from the {year} regular season. Points use Overtime Leagues scoring, and the average is per game.
            {injuriesAt && ` Injury statuses were last updated ${fmtDateTime(injuriesAt)}.`}
          </p>
          <ul data-tour="list" className="@container overflow-hidden rounded-lg border border-border bg-surface">
            {list.slice(0, limit).map((p) => {
              const on = chosen.has(p.player_id),
                full = !on && !openSlot(p.position, picks),
                t = teamInfo.get(p.team)!,
                n = counts.get(p.team)?.count ?? 0
              return (
                <li
                  key={p.player_id}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-2.5 last:border-0 @[680px]:flex-nowrap ${on ? 'state-bar bg-brand-soft [--state:var(--brand)]' : ''}`}
                >
                  <PlayerHeadshot playerId={p.player_id} name={p.full_name} team={p.team} position={p.position} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-tight">
                      {p.full_name}
                      {p.position === 'DEF' && ' D/ST'}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                      <span>
                        {p.position} · {p.team}
                      </span>
                      {t.has_bye && <Tag tone="warn">Round 1 Bye</Tag>}
                      <InjuryTag status={p.injury_status} />
                      {!on && n >= MAX_PER_TEAM && <span className="text-loss">{t.nickname} full</span>}
                    </div>
                  </div>
                  <SeasonStats player={p} />
                  <div className="w-[72px] shrink-0 text-right text-[12px] leading-snug text-muted">
                    <div>
                      <span className="tnum text-[14px] font-semibold text-text">{pts(p.season_points)}</span> pts
                    </div>
                    <div>
                      <span className="tnum text-[13px] font-medium text-text">
                        {p.games ? pts(p.season_points / p.games) : '–'}
                      </span>{' '}
                      avg<span className="sr-only"> per game</span>
                    </div>
                  </div>
                  {on ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => remove(p.player_id)}
                      aria-label={`Remove ${p.full_name}`}
                      className="btn btn-quiet !px-3"
                    >
                      <X size={16} aria-hidden />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || full}
                      onClick={() => add(p)}
                      aria-label={full ? `${p.position} spots are full` : `Add ${p.full_name}`}
                      className="btn !px-3"
                    >
                      {full ? <span className="text-[12.5px]">Full</span> : <Plus size={16} aria-hidden />}
                    </button>
                  )}
                </li>
              )
            })}
            {list.length === 0 && (
              <li className="px-4 py-10 text-center text-[14.5px] text-muted">
                No players match.{' '}
                <button
                  type="button"
                  className="tap-target font-semibold underline"
                  onClick={() =>
                    pick(() => {
                      setPosition('ALL')
                      setTeam(null)
                      setQuery('')
                      setNeedOnly(false)
                    })
                  }
                >
                  Show everyone
                </button>
              </li>
            )}
          </ul>
          {list.length > limit && (
            <button type="button" className="btn btn-quiet mt-3 w-full" onClick={() => setLimit((l) => l + PAGE)}>
              Show more players
            </button>
          )}
        </section>

        <section
          aria-label="Your roster"
          data-tour="roster"
          className={`lg:sticky lg:top-5 ${view === 'roster' ? '' : 'max-lg:hidden'}`}
        >
          <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
            <h2 className="display text-2xl">Your Roster</h2>
            {cleared?.length && !picks.length ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => change(cleared)}
                className="btn btn-quiet !px-3 text-[13px]"
              >
                <Undo2 size={14} aria-hidden /> Undo clear
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || !picks.length}
                onClick={clear}
                className="btn btn-quiet !px-3 text-[13px]"
              >
                <RotateCcw size={14} aria-hidden /> Clear selections
              </button>
            )}
          </div>
          <ul
            className={`overflow-hidden rounded-lg border border-border bg-surface ${tour.step?.id === 'fill' ? 'tour-fill' : ''}`}
          >
            {SLOTS.map((slot, i) => {
              const id = picks.find((p) => p.slot === slot)?.player_id,
                p = id ? players.get(id) : undefined,
                bad = p && counts.get(p.team)?.state === 'over',
                pos = slotPosition(slot)
              return (
                <li
                  key={slot}
                  style={{ '--i': i } as React.CSSProperties}
                  className={`flex min-h-11 items-center gap-2.5 border-b border-border pl-3 last:border-0 ${bad ? 'bg-loss-soft' : ''}`}
                >
                  <span className="eyebrow w-8 shrink-0">{pos}</span>
                  {id ? (
                    <>
                      {p ? (
                        <PlayerHeadshot
                          key={id}
                          playerId={id}
                          name={p.full_name}
                          team={p.team}
                          position={p.position}
                          size={32}
                        />
                      ) : (
                        <EmptyFace />
                      )}
                      <span className="min-w-0 flex-1 py-1.5 text-[14px] font-medium leading-tight">
                        {p ? `${p.full_name}${pos === 'DEF' ? ' D/ST' : ''}` : 'No longer available'}
                        {p?.injury_status && (
                          <span className="mt-1 block">
                            <InjuryTag status={p.injury_status} />
                          </span>
                        )}
                      </span>
                      {p && p.position !== 'DEF' && <TeamLogo team={p.team} />}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => remove(id)}
                        aria-label={`Remove ${p?.full_name ?? 'player'}`}
                        className="tap-target flex items-center justify-center px-2 text-muted hover:text-text"
                      >
                        <X size={15} aria-hidden />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        pick(() => {
                          setPosition(pos)
                          setTeam(null)
                          setView('players')
                        })
                      }
                      className="tap-target flex flex-1 items-center gap-2.5 text-left text-[14px] text-muted hover:text-text hover:underline"
                    >
                      <EmptyFace />
                      {`Choose ${pos === 'DEF' ? 'a defense' : pos === 'RB' ? 'an RB' : `a ${pos}`}`}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-[13px] text-muted">
            {ROSTER_SHAPE.QB} QB, {ROSTER_SHAPE.RB} RB, {ROSTER_SHAPE.WR} WR, {ROSTER_SHAPE.TE} TE, {ROSTER_SHAPE.K} K,{' '}
            {ROSTER_SHAPE.DEF} DEF
          </p>
        </section>
      </div>

      <div
        data-tour="bar"
        data-tour-edge="bottom"
        className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-border-strong bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0" role="status">
            {check.valid ? (
              <p className="text-[14px] font-semibold text-win">
                {mode === 'live' && sent ? 'Submitted' : 'Ready to submit'}
              </p>
            ) : (
              <>
                <p className={`text-[14px] font-semibold leading-snug ${over.length ? 'text-loss' : ''}`}>
                  {over.length ? over.map((t) => `${t.name}: ${t.count}/${MAX_PER_TEAM}`).join(', ') : check.issues[0]}
                </p>
                <p className="text-[12.5px] leading-snug text-muted">
                  {over.length ? 'Remove a player to fix this.' : check.issues[1]}
                </p>
              </>
            )}
            {mode === 'live' && !tour.step && (status === 'saving' || status === 'saved') && (
              <p className="text-[12.5px] text-muted">{status === 'saving' ? 'Saving draft…' : 'Draft saved'}</p>
            )}
          </div>
          <button
            type="button"
            data-tour="check-button"
            className="btn shrink-0"
            disabled={busy || (check.valid && mode === 'live' && sent)}
            onClick={submit}
          >
            {busy
              ? 'Submitting…'
              : mode === 'practice'
                ? 'Check My Score'
                : !check.valid
                  ? 'Check My Roster'
                  : submitted && !tour.step
                    ? 'Submit Changes'
                    : 'Submit Roster'}
          </button>
        </div>
      </div>
      <RosterCheck
        open={checking}
        touring={tour.step !== null}
        onClose={() => setChecking(false)}
        todo={rosterTodo(picks, players, teams)}
        nicknames={teamInfo}
        onTeam={(t) => show('ALL', t)}
        onPosition={(p) => show(p, null)}
      >
        {mode === 'live' ? (
          'On your real roster, that button sends it in. This one was only practice, so nothing was submitted.'
        ) : (
          <>
            It would have scored <strong>{pts(score)} points</strong> in this postseason
            {field?.length
              ? `, good for ${field.filter((x) => x > score).length + 1} of ${field.length + 1} in the demo league`
              : ''}
            .
          </>
        )}
      </RosterCheck>
      <BuilderTourStop tour={tour} />
    </div>
  )
}

/** A line of its own on a phone, beside the name where the list is wide enough. */
const SeasonStats = ({ player: p }: { player: BuilderPlayer }) =>
  p.line.length ? (
    <dl className="order-last grid w-full grid-cols-5 gap-x-1 @[680px]:order-none @[680px]:w-auto @[680px]:grid-cols-[repeat(5,52px)] @[680px]:gap-x-2">
      {SEASON_COLUMNS[p.position].map((c, i) => (
        <div key={c.label} className="flex flex-col-reverse justify-end @[680px]:text-right">
          <dt className="text-[11.5px] leading-tight text-muted">
            <abbr title={c.full} className="no-underline">
              {c.label}
            </abbr>
          </dt>
          <dd className="tnum text-[13.5px] font-medium leading-tight">{p.line[i]}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="order-last w-full text-[12.5px] text-muted @[680px]:order-none @[680px]:w-auto">
      No regular season games
    </p>
  )
const EmptyFace = () => (
  <span aria-hidden className="size-8 shrink-0 rounded-full border border-dashed border-border-strong" />
)
