import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { ConfirmForm } from '@/components/login-form'
import { PlainShell } from '@/components/ui/page'
import { safeNext } from '@/lib/safe-next'
import { OLD_LINK, SIGN_IN_COOKIE } from '@/lib/sign-in'
export const metadata: Metadata = { title: 'Finish signing in', referrer: 'no-referrer', robots: { index: false } }

/**
 * The emailed link lands here and waits for a tap. Mail scanners open every
 * link they see; if opening it were enough, they would use it up first.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; code?: string; error_code?: string; next?: string }>
}) {
  const { token_hash, code, error_code, next } = await searchParams
  return (
    <PlainShell>
      <h1 className="display mb-4 text-[44px]">You’re almost in</h1>
      <ConfirmForm
        name={token_hash ? 'token_hash' : 'code'}
        value={token_hash ?? code}
        next={safeNext(next)}
        sentTo={(await cookies()).get(SIGN_IN_COOKIE)?.value}
        failed={token_hash || code ? undefined : error_code ? OLD_LINK : 'This sign-in link is incomplete.'}
      />
      <p className="mt-6 text-[14px]">
        <Link href="/login" className="tap-target inline-flex items-center text-brand underline">
          Get a new email
        </Link>
      </p>
    </PlainShell>
  )
}
