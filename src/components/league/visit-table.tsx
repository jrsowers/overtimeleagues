import { SectionHeader } from '@/components/ui/primitives'
import type { AdVisits } from '@/lib/data/admin'
import type { VisitStep } from '@/lib/visit'

const COLUMNS: [VisitStep, string][] = [
  ['visit', 'Visited'],
  ['builder', 'Opened the demo'],
  ['score', 'Checked a score'],
  ['form', 'Opened the form'],
  ['asked', 'Asked for a league'],
]
/** Which ads bring people, and how far those people get. */
export function VisitTable({ rows }: { rows: AdVisits[] }) {
  return (
    <section>
      <SectionHeader title="Visitors" action={<span className="text-[14px] text-muted">Last 90 days</span>} />
      {!rows.length && <p className="text-[15px] text-muted">Nobody has been counted yet.</p>}
      <ul>
        {rows.map((r) => (
          <li
            key={r.ad}
            className="grid gap-x-6 gap-y-2 border-b border-border py-3.5 lg:grid-cols-[15rem_1fr] lg:items-center"
          >
            <h3 className="break-words text-[16px] font-semibold">{r.ad || 'No ad link'}</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
              {COLUMNS.map(([step, label]) => (
                <div key={step} className="flex flex-col-reverse justify-end">
                  <dt className="text-[13px] text-muted">{label}</dt>
                  <dd className="text-[18px] font-semibold tnum">{r[step].toLocaleString('en-US')}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-muted">
        Each ad’s link carries its name. A browser counts once for each step every 30 days. People who are signed in, or
        whose browser asks not to be tracked, aren’t counted.
      </p>
    </section>
  )
}
