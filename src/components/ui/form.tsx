'use client'
import { startTransition, useActionState, useId, useState } from 'react'
import { useFormStatus } from 'react-dom'
import type { FormState } from '@/app/actions'
import { Notice } from './page'

export function Submit({
  children,
  className = 'btn',
  pendingLabel = 'Working…',
}: {
  children: React.ReactNode
  className?: string
  pendingLabel?: string
}) {
  const { pending } = useFormStatus()
  return (
    <button className={className} disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  )
}
export function Field({
  label,
  hint,
  name,
  multiline,
  rows = 3,
  ...rest
}: {
  label: string
  hint?: string
  name: string
  multiline?: boolean
  rows?: number
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId(),
    p = { id, name, className: 'field mt-1.5', 'aria-describedby': hint ? `${id}-h` : undefined }
  return (
    <div>
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
      </label>
      {multiline ? (
        <textarea
          {...p}
          rows={rows}
          required={rest.required}
          maxLength={rest.maxLength}
          defaultValue={rest.defaultValue}
          placeholder={rest.placeholder}
        />
      ) : (
        <input {...p} {...rest} />
      )}
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-[13px] text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
/**
 * A form whose action reports back in place. React clears a form after its
 * action runs, even on an error, so submit by hand to keep what was typed.
 * `action` stays for browsers where scripts have not loaded.
 */
export function ActionForm({
  action,
  children,
  submit,
  quiet,
  disabled,
  className = 'space-y-4',
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>
  children?: React.ReactNode
  submit: string
  quiet?: boolean
  disabled?: boolean
  className?: string
}) {
  const [state, run, pending] = useActionState(action, {})
  return (
    <form
      action={run}
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        startTransition(() => run(data))
      }}
      className={className}
    >
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.notice && !state.error && <Notice tone="good">{state.notice}</Notice>}
      {children}
      <button className={`btn ${quiet ? 'btn-quiet' : ''}`} disabled={pending || disabled}>
        {pending ? 'Working…' : submit}
      </button>
    </form>
  )
}
/** Two taps for anything that cannot be undone. */
export function ConfirmButton({ children, confirm }: { children: React.ReactNode; confirm: string }) {
  const [armed, setArmed] = useState(false)
  return armed ? (
    <span className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="confirm" value="yes" />
      <Submit className="btn !bg-loss !text-white">{confirm}</Submit>
      <button type="button" className="btn btn-quiet" onClick={() => setArmed(false)}>
        Cancel
      </button>
    </span>
  ) : (
    <button type="button" className="btn btn-quiet" onClick={() => setArmed(true)}>
      {children}
    </button>
  )
}
export function CopyButton({ text, children }: { text: string; children: React.ReactNode }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 2000)
        } catch {}
      }}
    >
      {done ? 'Copied' : children}
    </button>
  )
}
