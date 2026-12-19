import type { Metadata } from 'next'
import { RulesContent } from '@/components/league/rules-content'
import { PlainShell } from '@/components/ui/page'
export const metadata: Metadata = { title: 'Rules and scoring' }
export default function Page() {
  return (
    <PlainShell narrow={false}>
      <h1 className="display mb-8 text-[44px]">Rules and scoring</h1>
      <RulesContent />
    </PlainShell>
  )
}
