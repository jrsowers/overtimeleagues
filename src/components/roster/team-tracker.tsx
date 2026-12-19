import { AlertTriangle, Check, Circle } from 'lucide-react'
import { TeamLogo } from '@/components/ui/player-headshot'
import type { TeamCheck } from '@/lib/roster/validate'
import { MAX_PER_TEAM } from '@/lib/season/config'

const LOOK = {
  missing: {
    box: 'border-dashed border-border-strong bg-surface',
    text: 'text-muted',
    icon: Circle,
    say: 'needs a player',
  },
  ok: { box: 'border-live/35 bg-live-soft', text: 'text-win', icon: Check, say: 'covered' },
  full: { box: 'border-live/35 bg-live-soft', text: 'text-win', icon: Check, say: 'covered and full' },
  over: {
    box: 'border-loss bg-loss-soft ring-1 ring-loss',
    text: 'text-loss',
    icon: AlertTriangle,
    say: 'has too many players',
  },
}
/** All 14 teams at a glance. Every state has an icon and a count, never color alone. Tap a team to see its players. */
export function TeamTracker({
  teams,
  conferences,
  selected,
  onSelect,
}: {
  teams: TeamCheck[]
  conferences: Map<string, { conference: string; nickname: string }>
  selected: string | null
  onSelect: (team: string | null) => void
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {(['AFC', 'NFC'] as const).map((c) => (
        <div key={c}>
          <div className="eyebrow mb-1.5">{c}</div>
          <ul className="grid grid-cols-1 gap-1.5 min-[360px]:grid-cols-2">
            {teams
              .filter((t) => conferences.get(t.team)?.conference === c)
              .map((t) => {
                const l = LOOK[t.state],
                  Icon = l.icon,
                  on = selected === t.team
                return (
                  <li key={t.team}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => onSelect(on ? null : t.team)}
                      className={`tap-target flex h-full w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${l.box} ${on ? 'outline-2 outline-offset-1 outline-brand' : ''}`}
                    >
                      <TeamLogo team={t.team} size={22} />
                      <span className="min-w-0 flex-1 text-[13px] font-medium leading-tight">
                        <span className="max-sm:hidden">{t.name}</span>
                        <span className="sm:hidden">{conferences.get(t.team)?.nickname}</span>
                      </span>
                      <span className={`flex items-center gap-1 text-[13px] font-bold tnum ${l.text}`}>
                        <Icon size={13} aria-hidden />
                        {t.count}/{MAX_PER_TEAM}
                      </span>
                      <span className="sr-only">{l.say}</span>
                    </button>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
    </div>
  )
}
