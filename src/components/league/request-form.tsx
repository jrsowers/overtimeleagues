'use client'
import { startTransition, useActionState } from 'react'
import { requestLeague } from '@/app/actions'
import { Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'

/** Asks to run a league. Signed-in people use the address they signed in with, because that is what gets approved. */
export function RequestForm({ name, email }: { name: string; email: string | null }) {
  const [state, run, pending] = useActionState(requestLeague, {})
  if (state.notice)
    return (
      <Notice tone="good">
        <strong>Your request is in.</strong> We’ll email you when it’s approved, with a link to set up your league.
      </Notice>
    )
  return (
    <form
      action={run}
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        startTransition(() => run(data))
      }}
      className="space-y-5"
    >
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Your name" name="name" required maxLength={60} autoComplete="name" defaultValue={name} />
      {email ? (
        <div className="text-[14px]">
          <div className="font-semibold">Email</div>
          <div className="mt-1 break-all text-[15px]">{email}</div>
        </div>
      ) : (
        <Field
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          required
          maxLength={200}
          autoComplete="email"
          hint="You’ll sign in with this address once you’re approved."
        />
      )}
      <Field
        label="A link that shows who you are"
        name="link"
        required
        maxLength={280}
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="instagram.com/yourname"
        hint="A social media profile or your own website."
      />
      <Field
        label="How many teams do you expect?"
        name="teams"
        type="number"
        min={2}
        max={200}
        required
        inputMode="numeric"
        hint="A good guess is fine."
      />
      <fieldset>
        <legend className="text-[14px] font-semibold">Will teams pay to enter?</legend>
        <div className="mt-1 flex flex-wrap gap-x-8">
          {(
            [
              ['free', 'No, it’s free'],
              ['paid', 'Yes, there’s an entry fee'],
            ] as const
          ).map(([value, text]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
              <input
                type="radio"
                name="money"
                value={value}
                required
                className="size-[20px] shrink-0 accent-[var(--brand)]"
              />
              {text}
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        label="Who’s playing?"
        name="note"
        multiline
        maxLength={500}
        hint="Optional. Friends, family, coworkers, or anything else we should know."
      />
      {/* People never see this. A script that fills in every box gives itself away. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <button className="btn" disabled={pending}>
        {pending ? 'Sending…' : 'Send my request'}
      </button>
    </form>
  )
}
