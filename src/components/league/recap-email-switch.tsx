import { setRecapEmails } from '@/app/actions'
import { ActionForm } from '@/components/ui/form'

export function RecapEmailSwitch({ token, on }: { token: string; on: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="display text-2xl">League emails are {on ? 'on' : 'off'}</h2>
      <p className="mb-4 mt-1.5 text-[15px] text-muted">
        {on
          ? 'You get this league’s recaps and any messages from your League Manager.'
          : 'You can still read every update on the league’s page. Nothing about this league will be emailed to you.'}
      </p>
      <ActionForm action={setRecapEmails} submit={on ? 'Stop league emails' : 'Send me league emails'}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="on" value={on ? 'no' : 'yes'} />
      </ActionForm>
    </div>
  )
}
