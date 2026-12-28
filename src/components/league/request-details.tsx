import { Tag } from '@/components/ui/primitives'
import { fmtDate, money } from '@/lib/format'
import { MONEY, payLabels, withLinks, type Money } from '@/lib/league-request'
import type { Database } from '@/types/supabase'

/** Typed by strangers, so links show their whole address and open in a tab that knows nothing about this one. */
export function RequestDetails({
  r,
  bare,
}: {
  r: Database['public']['Tables']['league_requests']['Row']
  bare?: boolean
}) {
  const facts: [string, string][] = [
    ['Heard about us', r.heard],
    ['League name', r.league_name],
    ['Teams', String(r.teams)],
    ['Free or paid', MONEY[r.money as Money]],
    ...(r.money === 'free'
      ? []
      : ([
          [
            'Entry fee',
            r.fee_cents ? `${money(r.fee_cents)} (${money(r.fee_cents * r.teams)} prize pool)` : 'Not decided',
          ],
          ['Ways to pay', payLabels(r.pay_by, r.pay_other) || 'Not decided'],
        ] as [string, string][])),
    ['Playing too', r.team_name ? `Yes, as ${r.team_name}` : 'No'],
  ]
  return (
    <div className="min-w-0 flex-1 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
      {!bare && <h3 className="text-[18px] font-semibold">{r.name}</h3>}
      <div>{r.email}</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <Tag>Asked {fmtDate(r.created_at)}</Tag>
        {!r.signed_in && <Tag>Email not confirmed yet</Tag>}
      </div>
      <p className="mt-3 whitespace-pre-wrap">
        {withLinks(r.proof).map((w, i) =>
          w.href ? (
            <a
              key={i}
              href={w.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="tap-target inline-flex max-w-full items-center text-brand underline"
            >
              {w.text}
            </a>
          ) : (
            w.text
          ),
        )}
      </p>
      <dl className="mt-3 space-y-1 text-[14.5px]">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="inline text-muted">{k}:</dt> <dd className="inline font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
