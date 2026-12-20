import { Tag } from '@/components/ui/primitives'
import { describeInjury } from '@/lib/season/injury'

export function InjuryTag({ status }: { status: string | null | undefined }) {
  const i = describeInjury(status)
  return i ? (
    <span title={i.meaning} className="inline-flex">
      <Tag tone={i.tone}>{i.label}</Tag>
    </span>
  ) : null
}
