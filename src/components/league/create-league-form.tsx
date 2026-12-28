'use client'
import { useState } from 'react'
import { createLeague } from '@/app/actions'
import { ActionForm, Field } from '@/components/ui/form'
import { AT_JOIN_CAP } from '@/lib/limits'

export function CreateLeagueForm({ name, canPlay }: { name: string; canPlay: boolean }) {
  const [playing, setPlaying] = useState(canPlay)
  return (
    <ActionForm action={createLeague} submit="Create league">
      <Field label="League name" name="name" required maxLength={60} />
      <Field
        label="Entry fee per team, in dollars"
        name="fee"
        type="number"
        min={0}
        max={1000}
        step="1"
        inputMode="decimal"
        defaultValue={10}
        hint="Enter 0 for a free league. Players pay you directly, and a team only counts once you record its payment before kickoff."
      />
      <Field
        label="How should people pay you?"
        name="note"
        multiline
        maxLength={300}
        hint="Optional. You’ll add your PayPal, Venmo, Zelle or Cash App on the next screen."
      />
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold">
        <input
          type="checkbox"
          name="playing"
          checked={playing}
          disabled={!canPlay}
          onChange={(e) => setPlaying(e.target.checked)}
          className="size-[22px] shrink-0 accent-[var(--brand)]"
        />
        I’m playing in this league too
      </label>
      {!canPlay && <p className="text-[13px] text-muted">{AT_JOIN_CAP} You can still run this one.</p>}
      {playing && (
        <>
          <Field
            label="Your full name"
            name="manager"
            required
            maxLength={40}
            autoComplete="name"
            defaultValue={name}
            hint="First and last. It shows under your team name on the leaderboard."
          />
          <Field label="Your team name" name="team" required maxLength={40} />
        </>
      )}
    </ActionForm>
  )
}
