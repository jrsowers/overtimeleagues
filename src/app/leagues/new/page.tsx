import type { Metadata } from 'next'
import { createLeague } from '@/app/actions'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice, PlainShell } from '@/components/ui/page'
import { requireViewer } from '@/lib/data/access'
export const metadata: Metadata = { title: 'Create a league' }
export default async function Page() {
  const viewer = await requireViewer('/leagues/new')
  return (
    <PlainShell>
      <h1 className="display mb-6 text-[44px]">Create a league</h1>
      {!viewer.canCreate ? (
        <Notice tone="warn">Your account can’t create leagues yet. Ask whoever runs this site to turn it on.</Notice>
      ) : (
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
            hint="You can add LeagueSafe, Venmo, PayPal and other links in League Settings."
          />
        </ActionForm>
      )}
    </PlainShell>
  )
}
