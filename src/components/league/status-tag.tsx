import { LiveBadge, Tag } from '@/components/ui/primitives'
import type { TeamStatus } from '@/lib/season/status'
export function StatusTag({ status }: { status: TeamStatus }) {
  return status === 'playing' ? (
    <LiveBadge label="Playing" />
  ) : status === 'eliminated' ? (
    <Tag tone="loss">Out</Tag>
  ) : status === 'bye' ? (
    <Tag tone="brand">Bye</Tag>
  ) : status === 'played' ? (
    <Tag>Played</Tag>
  ) : (
    <Tag tone="live">Alive</Tag>
  )
}
