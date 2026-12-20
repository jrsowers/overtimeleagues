/** Rules and scoring, rendered from the same constants the scorer uses. */
import { OVERTIME, type Rule } from '@/lib/scoring/rules'
import { MAX_PER_TEAM, POSITIONS, ROSTER_SHAPE, ROSTER_SIZE, PLAYOFF_TEAM_COUNT } from '@/lib/season/config'
import { SectionHeader } from '@/components/ui/primitives'

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')
function Row({ label, points, per }: { label: string; points: number; per?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border px-4 py-2 last:border-0">
      <span className="text-[14px]">{label}</span>
      <span className={`tnum shrink-0 font-mono text-[13px] font-semibold ${points < 0 ? 'text-loss' : ''}`}>
        {per ?? sign(points)}
      </span>
    </div>
  )
}
const Table = ({ title, rules, children }: { title: string; rules: Rule[]; children?: React.ReactNode }) => (
  <section className="rounded-lg border border-border bg-surface">
    <h3 className="display border-b border-border px-4 py-3 text-xl">{title}</h3>
    {rules.map((r) => (
      <Row key={r.label} {...r} />
    ))}
    {children}
  </section>
)
export function ScoringTables() {
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <Table title="Offense" rules={OVERTIME.offense} />
      <div className="grid gap-4">
        <Table title="Kickers" rules={OVERTIME.kicking} />
        <Table title="Team defense" rules={OVERTIME.defense}>
          {OVERTIME.pointsAllowed.map((b) => (
            <Row key={b.label} label={b.label} points={b.points} />
          ))}
        </Table>
      </div>
    </div>
  )
}
const PLACE = ['first', 'second', 'third', 'fourth', 'fifth']
export function RulesContent({ split }: { split?: number[] | null }) {
  const shape = POSITIONS.map((p) => `${ROSTER_SHAPE[p]} ${p === 'DEF' ? 'team defenses' : p}`)
  const rules: [string, string][] = [
    [
      'Build one roster',
      `Pick ${ROSTER_SIZE} players: ${shape.slice(0, -1).join(', ')} and ${shape.at(-1)}. There is no draft, so other teams can pick the same players you do.`,
    ],
    [
      `Cover all ${PLAYOFF_TEAM_COUNT} teams`,
      `You need at least one player from every playoff team. That leaves two spots for a second player. No team can have more than ${MAX_PER_TEAM}.`,
    ],
    [
      'Lock it in',
      'Rosters lock one hour before the first Wild Card kickoff. Until then you can change yours as often as you like, and nobody else can see it.',
    ],
    [
      'Then hands off',
      'No trades, no waivers, no injury replacements. A player who is hurt, on a bye or knocked out scores zero.',
    ],
    [
      'Pay before kickoff',
      'If your league has an entry fee, it has to be paid and recorded by your League Manager before the first Wild Card kickoff. If it isn’t, your roster is not eligible to play.',
    ],
    ['Highest total wins', 'Points add up across all four rounds. The highest total after the Super Bowl wins.'],
  ]
  return (
    <div className="space-y-10">
      <section>
        <SectionHeader title="How it works" />
        <ol className="grid gap-3 sm:grid-cols-2">
          {rules.map(([t, d], i) => (
            <li key={t} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2.5">
                <span className="display text-2xl italic text-accent-text">{i + 1}</span>
                <h3 className="text-[15px] font-semibold">{t}</h3>
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <section id="scoring">
        <SectionHeader title="Scoring" />
        <p className="mb-4 max-w-2xl text-[14.5px] leading-relaxed text-muted">
          Half a point per catch. Turnovers cost the player who commits them and pay the defense that takes the ball.
          Longer field goals are worth more, and missing one you should make costs you.
        </p>
        <ScoringTables />
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <div>
          <SectionHeader title="Breaking a tie" />
          <ol className="list-decimal space-y-1.5 pl-5 text-[14.5px]">
            <li>Highest score in the Super Bowl</li>
            <li>Most players who took the field in the Super Bowl</li>
            <li>Still level? The tied teams split the prize.</li>
          </ol>
        </div>
        <div>
          <SectionHeader title="Prizes" />
          <p className="text-[14.5px] leading-relaxed">
            {!split
              ? 'If the pot is $200 or less, the winner takes all of it. Above that, first gets 60%, second 30% and third 10%.'
              : split.length === 1
                ? 'The winner takes the whole pot.'
                : `The pot pays ${split.length} places: ${split.map((p, i) => `${PLACE[i]} gets ${p}%`).join(', ')}.`}
          </p>
        </div>
      </section>
      <p className="max-w-2xl text-[13.5px] leading-relaxed text-muted">
        Scores update during games and can shift afterward when the NFL corrects a stat. The League Manager closes out
        the league once the final numbers settle.
      </p>
    </div>
  )
}
