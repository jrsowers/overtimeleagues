'use client'
import { useState } from 'react'
import { sendFeedback, type FormState } from '@/app/actions'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'

export function FeedbackForm({ name, email }: { name: string; email: string }) {
  const [sent, setSent] = useState(false)
  if (sent)
    return (
      <Notice tone="good">
        <strong>Thanks! Your feedback is on its way to us.</strong> If we have a question, we’ll reply by email.
      </Notice>
    )
  return (
    <ActionForm
      action={async (state: FormState, form: FormData) => {
        const result = await sendFeedback(state, form)
        if (result.notice) setSent(true)
        return result
      }}
      submit="Send Feedback"
    >
      <Field label="Your Name" name="name" required maxLength={40} autoComplete="name" defaultValue={name} />
      <Field
        label="Your Email Address"
        name="email"
        type="email"
        required
        maxLength={200}
        autoComplete="email"
        defaultValue={email}
      />
      <Field label="Your Feedback" name="body" multiline rows={7} required maxLength={5000} />
    </ActionForm>
  )
}
