import { ExternalLink } from 'lucide-react'
import { Tag } from '@/components/ui/primitives'
import { fmtDate } from '@/lib/format'
import type { Database } from '@/types/supabase'

/** Typed by strangers, so the link shows its whole address and opens in a tab that knows nothing about this one. */
export function RequestDetails({
  r,
  bare,
}: {
  r: Database['public']['Tables']['league_requests']['Row']
  bare?: boolean
}) {
  return (
    <div className="flex-1 text-[15px] leading-relaxed">
      {!bare && <h3 className="break-words text-[18px] font-semibold">{r.name}</h3>}
      <div className="break-all">{r.email}</div>
      <a
        href={r.link}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="tap-target inline-flex items-center gap-1.5 break-all text-brand underline"
      >
        {r.link}
        <ExternalLink size={15} aria-hidden className="shrink-0" />
      </a>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <Tag>{r.teams} teams</Tag>
        <Tag tone={r.paid ? 'warn' : 'neutral'}>{r.paid ? 'Paid league' : 'Free league'}</Tag>
        <Tag>Asked {fmtDate(r.created_at)}</Tag>
        {!r.signed_in && <Tag>Email not confirmed yet</Tag>}
      </div>
      {r.note && <p className="mt-3 whitespace-pre-wrap break-words text-[14.5px]">{r.note}</p>}
    </div>
  )
}
