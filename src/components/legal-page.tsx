import type { ReactNode } from 'react'
import { PlainShell } from '@/components/ui/page'

/** The privacy and terms pages. Every statement on them has to match what the code does. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <PlainShell>
      <h1 className="display text-[clamp(36px,10vw,48px)] leading-[.98]">{title}</h1>
      <p className="mt-3 text-[15px] text-muted">Last updated {updated}</p>
      <div className="mt-6 space-y-4 text-[16px] leading-relaxed [&_a]:text-brand [&_a]:underline [&_h2]:pt-5 [&_h2]:text-[20px] [&_h2]:font-semibold [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </PlainShell>
  )
}
/** A link inside a sentence, tall enough to tap. */
export const Mail = ({ to }: { to: string }) => (
  <a className="tap-target inline-flex items-center" href={`mailto:${to}`}>
    {to}
  </a>
)
