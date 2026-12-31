'use client'
import { startTransition, useActionState } from 'react'
import { confirmLink, restartSignIn, sendLink, verifyCode, type FormState } from '@/app/actions'
import { AgreeLine } from '@/components/agree-line'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'

const pressed = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
}
const CodeField = () => (
  <Field
    label="Six-digit code"
    name="token"
    inputMode="numeric"
    autoComplete="one-time-code"
    maxLength={12}
    className="field mt-1.5 font-mono text-[20px] tracking-[.3em]"
  />
)

/** One email, two ways in: tap the button in it, or type its code here. `sentTo` is an address we emailed within the hour. */
export function LoginForm({ next, sentTo }: { next: string; sentTo?: string }) {
  const [state, run, pending] = useActionState(
    async (prev: FormState, f: FormData): Promise<FormState> => {
      const step = f.get('step')
      return step === 'restart' ? restartSignIn() : step === 'code' ? verifyCode(prev, f) : sendLink(prev, f)
    },
    sentTo ? { email: sentTo, notice: 'sent' } : {},
  )
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    const d = pressed(e)
    startTransition(() => run(d))
  }
  if (state.notice !== 'sent')
    return (
      <form onSubmit={submit} className="space-y-4">
        <p className="pb-2 text-[15px] leading-relaxed text-muted">
          Enter the email you originally used to join your league below. We’ll email you a single use sign-in link.
          There’s no username or password to worry about.
        </p>
        {state.error && <Notice tone="error">{state.error}</Notice>}
        <input type="hidden" name="next" value={next} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
        />
        <button className="btn w-full" disabled={pending}>
          {pending ? 'Sending…' : 'Send Me A Sign In Link'}
        </button>
        <AgreeLine button="Send Me A Sign In Link" />
      </form>
    )
  return (
    <form key="code" onSubmit={submit} className="space-y-4">
      <Notice tone="good">
        We emailed <strong className="break-all">{state.email}</strong>. Enter the code from that email here, or tap the
        button in it. Both work for one hour.
      </Notice>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={state.email} />
      <CodeField />
      <button className="btn w-full" name="step" value="code" disabled={pending}>
        {pending ? 'Working…' : 'Sign In'}
      </button>
      <div className="flex flex-wrap gap-3 border-t border-border pt-4">
        <button className="btn btn-quiet" name="step" value="again" disabled={pending}>
          Send A New Email
        </button>
        <button className="btn btn-quiet" name="step" value="restart" disabled={pending}>
          Use Another Address
        </button>
      </div>
    </form>
  )
}

/** Where the button in the email lands. If its link is no good, the code from the newest email works right here. */
export function ConfirmForm({
  name,
  value,
  next,
  sentTo,
  failed,
}: {
  name: 'token_hash' | 'code'
  value?: string
  next: string
  sentTo?: string
  /** The link was already bad when the page opened. */ failed?: string
}) {
  const [state, run, pending] = useActionState(confirmLink, failed ? { error: failed } : {})
  if (state.error)
    return (
      <div className="space-y-4">
        <Notice tone="error">{state.error}</Notice>
        <p className="text-[15px] leading-relaxed text-muted">
          Open the newest email from us and enter its six-digit code here.
        </p>
        <ActionForm action={verifyCode} submit="Sign In">
          <input type="hidden" name="next" value={next} />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={sentTo}
          />
          <CodeField />
        </ActionForm>
      </div>
    )
  return (
    <form
      action={run}
      onSubmit={(e) => {
        const d = pressed(e)
        startTransition(() => run(d))
      }}
      className="space-y-4"
    >
      <p className="text-[15px] text-muted">Tap the button to sign in on this device.</p>
      <input type="hidden" name={name} value={value} />
      <input type="hidden" name="next" value={next} />
      <button className="btn" disabled={pending}>
        {pending ? 'Working…' : 'Finish signing in'}
      </button>
    </form>
  )
}
