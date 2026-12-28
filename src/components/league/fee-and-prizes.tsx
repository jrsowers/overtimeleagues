'use client'
import { useState } from 'react'
import { updateMoney } from '@/app/actions'
import { ActionForm, Field } from '@/components/ui/form'
import { dollarsInput, money, readDollars } from '@/lib/format'
import { PRIZE_SPLITS, prizesFor, readSplit } from '@/lib/scoring/standings'

/** The prizes follow the fee as it's typed, for a league filled to its maximum. */
export function FeeAndPrizes({
  slug,
  feeCents,
  split,
  teams,
}: {
  slug: string
  feeCents: number
  split: string
  teams: number
}) {
  const [fee, setFee] = useState(dollarsInput(feeCents)),
    cents = readDollars(fee) ?? 0,
    pot = cents * teams
  return (
    <ActionForm action={updateMoney} submit="Save Fee And Prizes">
      <input type="hidden" name="slug" value={slug} />
      <Field
        label="Entry Fee For Each Team"
        name="fee"
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        value={fee}
        onChange={(e) => setFee(e.target.value)}
        onBlur={() => {
          const typed = readDollars(fee)
          if (typed !== null) setFee(dollarsInput(typed))
        }}
        hint="Enter $0.00 for a free league."
      />
      <div>
        <label className="block text-[14px] font-semibold">
          How Prizes Get Paid Out
          <select name="split" defaultValue={split} aria-describedby="prizes-h" className="field mt-1.5 font-normal">
            {PRIZE_SPLITS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
                {pot > 0 && `: ${prizesFor(pot, readSplit(s.value)).map(money).join(' / ')}`}
              </option>
            ))}
          </select>
        </label>
        <p id="prizes-h" className="mt-1 text-[13px] text-muted">
          {pot > 0
            ? `These amounts are for a full league of ${teams} teams. The real prizes depend on how many teams pay.`
            : 'A free league has no prize money.'}
        </p>
      </div>
    </ActionForm>
  )
}
