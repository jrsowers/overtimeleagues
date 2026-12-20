import { TeamLogo } from '@/components/ui/player-headshot'

/** Every playoff team as a button, in alphabetical order so a team is always where you expect it. */
export function TeamFilter({
  teams,
  selected,
  onSelect,
}: {
  teams: { team: string; name: string }[]
  selected: string | null
  onSelect: (team: string | null) => void
}) {
  const look = (on: boolean) =>
    `tap-target flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border py-1 text-[11.5px] font-semibold leading-none ${on ? 'border-brand bg-brand text-brand-ink' : 'border-border-strong bg-surface hover:bg-surface-2'}`
  return (
    <div className="@container">
      {/* Fifteen buttons: three rows of five, or one row when there is room for it. */}
      <div
        role="group"
        aria-label="Team"
        className="grid grid-cols-5 gap-1.5 @min-[640px]:grid-cols-[repeat(15,minmax(0,1fr))] @min-[640px]:gap-1"
      >
        <button
          type="button"
          aria-pressed={selected === null}
          onClick={() => onSelect(null)}
          className={`${look(selected === null)} !text-[13px]`}
        >
          All
        </button>
        {[...teams]
          .sort((a, b) => a.team.localeCompare(b.team))
          .map((t) => {
            const on = selected === t.team
            return (
              <button
                key={t.team}
                type="button"
                aria-pressed={on}
                aria-label={`${t.team}, ${t.name}`}
                title={t.name}
                onClick={() => onSelect(on ? null : t.team)}
                className={look(on)}
              >
                <span className={on ? 'rounded-full bg-white p-0.5' : 'p-0.5'}>
                  <TeamLogo team={t.team} size={22} />
                </span>
                {t.team}
              </button>
            )
          })}
      </div>
    </div>
  )
}
