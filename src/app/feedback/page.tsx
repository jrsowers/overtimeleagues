import type { Metadata } from 'next'
import Link from 'next/link'
import { FeedbackForm } from '@/components/feedback-form'
import { PlainShell } from '@/components/ui/page'
import { getViewer } from '@/lib/data/access'
export const metadata: Metadata = { title: 'Send Feedback' }

export default async function Page() {
  const viewer = await getViewer()
  return (
    <PlainShell
      action={
        viewer && (
          <Link href="/dashboard" className="tap-target flex items-center px-2 text-[14px] hover:underline">
            Your Dashboard
          </Link>
        )
      }
    >
      <h1 className="display text-[clamp(36px,10vw,48px)] leading-[.98]">Send Feedback</h1>
      <p className="mb-6 mt-3 text-[16px] leading-relaxed text-muted">
        Found a problem, or have an idea for Overtime Leagues? Tell us about it.
      </p>
      <FeedbackForm name={viewer?.name ?? ''} email={viewer?.email ?? ''} />
    </PlainShell>
  )
}
