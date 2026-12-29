'use client'
import { useEffect, useRef } from 'react'
import { ArrowLeftRight, CheckCircle2, CircleHelp, Plus, UserMinus, Users } from 'lucide-react'
import { TeamLogo } from '@/components/ui/player-headshot'
import type { RosterTodo } from '@/lib/roster/validate'
import { MAX_PER_TEAM, type Position } from '@/lib/season/config'

const s = (n: number) => (n === 1 ? '' : 's')
const chip =
  'tap-target inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[13.5px] font-semibold hover:bg-surface-2'

/** What still stands between these picks and a legal roster. `children` is what to say once nothing does. */
export function RosterCheck({
  open,
  touring,
  onClose,
  todo,
  nicknames,
  onTeam,
  onPosition,
  children,
}: {
  open: boolean
  /** The tour brings its own darkness, and has to stay clickable on top of this. */ touring?: boolean
  onClose: () => void
  todo: RosterTodo
  nicknames: Map<string, { nickname: string }>
  /** Shows the players from a team, or at a position. */
  onTeam: (team: string) => void
  onPosition: (position: Position) => void
  children: React.ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current
    if (open && !d?.open) {
      if (touring) d?.show()
      else d?.showModal()
    } else if (!open && d?.open) d.close()
  }, [open, touring])
  const nick = (team: string) => nicknames.get(team)?.nickname ?? team,
    spots = todo.open.reduce((n, p) => n + p.count, 0),
    jobs: { key: string; icon: typeof Plus; title: string; body: React.ReactNode }[] = [
      ...todo.over.map((t) => ({
        key: t.team,
        icon: UserMinus,
        title: `Remove ${t.extra} ${nick(t.team)} player${s(t.extra)}`,
        body: (
          <p>
            You have {t.players.length}, and the limit is {MAX_PER_TEAM}:{' '}
            {t.players.map((p) => `${p.full_name}${p.position === 'DEF' ? ' D/ST' : ''}`).join(', ')}.
          </p>
        ),
      })),
      ...(todo.gone
        ? [
            {
              key: 'gone',
              icon: CircleHelp,
              title: `Replace ${todo.gone} player${s(todo.gone)}`,
              body: <p>Look for “No longer available” on your roster, and choose again.</p>,
            },
          ]
        : []),
      ...(todo.swaps
        ? [
            {
              key: 'swaps',
              icon: ArrowLeftRight,
              title: `Swap out ${todo.swaps} player${s(todo.swaps)}`,
              body: (
                <p>
                  You have more teams left to cover than open spots. Remove {todo.swaps} player{s(todo.swaps)} from a
                  team you have {MAX_PER_TEAM} of to make room.
                </p>
              ),
            },
          ]
        : []),
      ...(spots
        ? [
            {
              key: 'open',
              icon: Plus,
              title: `Fill ${spots} open spot${s(spots)}`,
              body: (
                <ul className="flex flex-wrap gap-1.5" aria-label="Open spots">
                  {todo.open.map((p) => (
                    <li key={p.position}>
                      <button type="button" className={chip} onClick={() => onPosition(p.position)}>
                        {p.count} {p.position}
                      </button>
                    </li>
                  ))}
                </ul>
              ),
            },
          ]
        : []),
      ...(todo.missing.length
        ? [
            {
              key: 'missing',
              icon: Users,
              title: `Cover ${todo.missing.length} more team${s(todo.missing.length)}`,
              body: (
                <>
                  <p className="mb-2">You need at least one player from each.</p>
                  <ul className="flex flex-wrap gap-1.5" aria-label="Teams still to cover">
                    {todo.missing.map((t) => (
                      <li key={t.team}>
                        <button type="button" className={chip} onClick={() => onTeam(t.team)}>
                          <TeamLogo team={t.team} size={20} />
                          {nick(t.team)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ),
            },
          ]
        : []),
    ]
  return (
    <dialog
      ref={dialog}
      data-tour="check"
      aria-labelledby="roster-check"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className={`w-[calc(100%-32px)] max-w-lg overflow-y-auto rounded-xl bg-surface text-text backdrop:bg-black/65 ${touring ? 'fixed inset-x-0 bottom-auto top-4 z-[60] mx-auto max-h-[calc(100dvh-var(--tour-card,0px)-48px)] md:top-12 lg:mx-0 lg:left-[max(24px,calc(50vw-460px))]' : 'm-auto max-h-[calc(100dvh-32px)]'}`}
    >
      <div className="p-5 sm:p-7">
        <h2 id="roster-check" tabIndex={-1} className="display text-[32px] leading-[1.02] outline-none sm:text-[38px]">
          {jobs.length ? 'Not quite ready yet' : 'That’s a legal roster.'}
        </h2>
        {jobs.length ? (
          <>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">Here’s what’s left before your roster counts.</p>
            <ol className="mt-4 divide-y divide-border border-y border-border">
              {jobs.map(({ key, icon: Icon, title, body }) => (
                <li key={key} className="flex gap-3 py-3.5">
                  <Icon size={20} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
                  <div className="min-w-0 flex-1 text-[14.5px] leading-relaxed text-muted">
                    <h3 className="mb-1 text-[16px] font-semibold leading-snug text-text">{title}</h3>
                    {body}
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="mt-3 flex gap-3 text-[16px] leading-relaxed">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-win" aria-hidden />
            <span>{children}</span>
          </p>
        )}
        <button type="button" className="btn mt-5" onClick={() => dialog.current?.close()}>
          {jobs.length ? 'Keep Building' : 'Close'}
        </button>
      </div>
    </dialog>
  )
}
