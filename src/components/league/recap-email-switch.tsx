import { setRecapEmails } from '@/app/actions'
import { ActionForm } from '@/components/ui/form'

export function RecapEmailSwitch({ token, on }: { token: string; on: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="display text-2xl">Recap emails are {on ? 'on' : 'off'}</h2>
      <p className="mb-4 mt-1.5 text-[15px] text-muted">
        {on
          ? 'Every new recap lands in your inbox the morning after a round ends.'
          : 'You can still read every recap here. Nothing will be emailed to you about this league.'}
      </p>
      <ActionForm action={setRecapEmails} submit={on ? 'Stop recap emails' : 'Send me recap emails'}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="on" value={on ? 'no' : 'yes'} />
      </ActionForm>
    </div>
  )
}
