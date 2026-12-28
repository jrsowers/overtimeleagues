'use client'
import { startTransition, useActionState } from 'react'
import { sendLink, verifyCode, type FormState } from '@/app/actions'
import { Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'

/** One email, two ways in: tap the link, or type the code when the email is on another device. */
export function LoginForm({ next }: { next: string }) {
  const [state, run, pending] = useActionState(
    async (prev: FormState, f: FormData): Promise<FormState> =>
      f.get('step') === 'restart' ? {} : f.get('step') === 'code' ? verifyCode(prev, f) : sendLink(prev, f),
    {},
  )
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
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
      </form>
    )
  return (
    <form key="code" onSubmit={submit} className="space-y-4">
      <Notice tone="good">
        Check <strong className="break-all">{state.email}</strong> for your sign-in link. It works for one hour.
      </Notice>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={state.email} />
      <Field
        label="Or enter the code from the email"
        name="token"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={12}
        className="field mt-1.5 font-mono tracking-[.3em]"
      />
      <div className="flex flex-wrap gap-3">
        <button className="btn" name="step" value="code" disabled={pending}>
          {pending ? 'Checking…' : 'Sign in'}
        </button>
        <button className="btn btn-quiet" name="step" value="restart" disabled={pending}>
          Use another email
        </button>
      </div>
    </form>
  )
}
