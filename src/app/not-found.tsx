import Link from 'next/link'
import { PlainShell } from '@/components/ui/page'
export default function NotFound() {
  return (
    <PlainShell>
      <h1 className="display text-[44px]">Nothing here</h1>
      <p className="mt-3 text-[15px] text-muted">
        This page doesn’t exist, or it belongs to a league you’re not in. If someone invited you, open their invite link
        again.
      </p>
      <Link href="/" className="btn mt-6">
        Go To Your Dashboard
      </Link>
    </PlainShell>
  )
}
