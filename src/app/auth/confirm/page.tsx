import type { Metadata } from 'next'
import Link from 'next/link'
import { confirmLink } from '@/app/actions'
import { ActionForm } from '@/components/ui/form'
import { Notice, PlainShell } from '@/components/ui/page'
import { safeNext } from '@/lib/safe-next'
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
      {token_hash || code ? (
        <ActionForm action={confirmLink} submit="Finish signing in">
          <p className="text-[15px] text-muted">Tap the button to sign in on this device.</p>
          <input type="hidden" name={token_hash ? 'token_hash' : 'code'} value={token_hash ?? code} />
          <input type="hidden" name="next" value={safeNext(next)} />
        </ActionForm>
      ) : (
        <Notice tone="error">
          {error_code ? 'This sign-in link has expired or was already used.' : 'This sign-in link is incomplete.'}
        </Notice>
      )}
      <p className="mt-6 text-[14px]">
        <Link href="/login" className="tap-target inline-flex items-center text-brand underline">
          Get a new link
        </Link>
      </p>
    </PlainShell>
  )
}
