import { recordPayment, undoPayment } from '@/app/actions'
import { ActionForm, ConfirmButton, Field } from '@/components/ui/form'
import { Tag } from '@/components/ui/primitives'
import { fmtDateTime } from '@/lib/format'
import { RECORDED_AS } from '@/lib/payments/methods'

interface Record {
  paid_at: string | null
  paid_via: string | null
  paid_note: string | null
  claimed_at: string | null
  claimed_via: string | null
}
/** One team's money, as the league owner sees it: recorded, promised, or still owed. */
export function PaymentCell(p: {
  slug: string
  entryId: string
  team: string
  paid: boolean
  record: Record | null
  closed: boolean
  /** Rosters are public, so a recorded payment can no longer be taken back. */ locked: boolean
  final: boolean
}) {
  const ids = (
    <>
      <input type="hidden" name="slug" value={p.slug} />
      <input type="hidden" name="entry" value={p.entryId} />
    </>
  )
  if (p.paid)
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="text-[13px] leading-snug">
          <Tag tone="live">Paid</Tag>
          {p.record?.paid_via && (
            <span className="ml-2 text-muted">
              {p.record.paid_via}
              {p.record.paid_at && `, ${fmtDateTime(p.record.paid_at)}`}
            </span>
          )}
          {p.record?.paid_note && <div className="mt-0.5 break-words text-muted">{p.record.paid_note}</div>}
        </div>
        {!p.locked && (
          <form action={undoPayment}>
            {ids}
            <ConfirmButton confirm="Remove payment">Undo</ConfirmButton>
          </form>
        )}
      </div>
    )
  return (
    <details className="group open:basis-full">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-2.5">
        {p.closed ? (
          <Tag tone="loss">Not eligible</Tag>
        ) : p.record?.claimed_at ? (
          <Tag tone="warn">Says they paid by {p.record.claimed_via}</Tag>
        ) : (
          <Tag tone="loss">Not paid</Tag>
        )}
        {!p.final && <span className="btn group-open:hidden">Record payment</span>}
      </summary>
      {!p.final && (
        <div className="mt-2 max-w-md rounded-lg border border-border bg-surface p-4">
          <ActionForm action={recordPayment} submit={`Record payment for ${p.team}`}>
            {ids}
            <label className="block text-[14px] font-semibold">
              How it arrived
              <select name="via" defaultValue={p.record?.claimed_via ?? undefined} className="field mt-1.5 font-normal">
                {RECORDED_AS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <Field label="Note, if you want one" name="note" maxLength={200} hint="Only you can see this." />
            {p.closed && (
              <label className="flex cursor-pointer gap-3 text-[14.5px] leading-snug">
                <input
                  type="checkbox"
                  name="late"
                  required
                  className="mt-0.5 size-[22px] shrink-0 accent-[var(--brand)]"
                />
                This payment reached me before kickoff. Their roster will count again, and the leaderboard will say it
                was recorded late.
              </label>
            )}
          </ActionForm>
        </div>
      )}
    </details>
  )
}
