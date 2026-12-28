'use client'
import { startTransition, useActionState, useId } from 'react'
import { CircleCheck } from 'lucide-react'
import { joinList } from '@/app/actions'

/** The homepage list. Sits on the navy field in light and dark mode, so it sets its own colors. */
export function SignupForm() {
  const [state, run, pending] = useActionState(joinList, {}),
    id = useId()
  return (
    <section aria-labelledby={`${id}-h`} className="mt-8 max-w-xl">
      <h2 id={`${id}-h`} className="display text-[30px] leading-none sm:text-[34px]">
        The NFL postseason starts soon!
      </h2>
      {state.notice ? (
        <p role="status" className="mt-4 flex items-start gap-3 text-[17px] leading-relaxed">
          <CircleCheck size={24} aria-hidden className="mt-0.5 shrink-0 text-accent" />
          You’re on the list. We’ll email you when Overtime Leagues are ready to start.
        </p>
      ) : (
        <>
          <p className="mt-2.5 text-[17px] leading-relaxed text-[#c9d6ee]">
            Drop your email and we’ll let you know when Overtime Leagues are ready to start.
          </p>
          <form
            action={run}
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              startTransition(() => run(data))
            }}
            className="mt-5 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end"
          >
            <label className="block text-[14px] font-semibold">
              Name
              <input
                name="name"
                required
                maxLength={60}
                autoComplete="name"
                className="field mt-1.5 !border-transparent !bg-white font-normal !text-[#14100c]"
              />
            </label>
            <label className="block text-[14px] font-semibold">
              Email
              <input
                name="email"
                type="email"
                inputMode="email"
                required
                maxLength={200}
                autoComplete="email"
                className="field mt-1.5 !border-transparent !bg-white font-normal !text-[#14100c]"
              />
            </label>
            {/* People never see this. A script that fills in every box gives itself away. */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            <button className="btn btn-accent" disabled={pending}>
              {pending ? 'Saving…' : 'Notify me'}
            </button>
          </form>
          {state.error && (
            <p role="alert" className="mt-3 text-[15px] font-semibold text-[#ffb38a]">
              {state.error}
            </p>
          )}
        </>
      )}
    </section>
  )
}
