'use client'
import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { sendInvite, type FormState } from '@/app/actions'
import { ActionForm, Field } from '@/components/ui/form'
import { INVITES_PER_PERSON } from '@/lib/limits'

/** Emails one person the league's invite link. They still sign in and name their own team. */
export function AddTeam({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false),
    [sent, setSent] = useState(0)
  if (!open)
    return (
      <button type="button" className="btn mb-4 gap-2" onClick={() => setOpen(true)}>
        <UserPlus size={18} aria-hidden />
        Add New Team
      </button>
    )
  return (
    <div className="mb-5 max-w-xl rounded-lg border border-border bg-surface p-4">
      <ActionForm
        action={async (state: FormState, form: FormData) => {
          const result = await sendInvite(state, form)
          if (result.notice) setSent((n) => n + 1)
          return result
        }}
        submit="Send Invite"
      >
        <input type="hidden" name="slug" value={slug} />
        {/* A new key empties the box, ready for the next person. */}
        <Field
          key={sent}
          label="Their Email Address"
          name="email"
          type="email"
          required
          autoFocus
          maxLength={200}
          autoComplete="off"
          hint={`We’ll email them your invite link so they can sign in and name their team. Up to ${INVITES_PER_PERSON} invites a day.`}
        />
      </ActionForm>
    </div>
  )
}
