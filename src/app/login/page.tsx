import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/login-form'
import { PlainShell } from '@/components/ui/page'
import { getViewer } from '@/lib/data/access'
import { safeNext } from '@/lib/safe-next'
import { SIGN_IN_COOKIE } from '@/lib/sign-in'
export const metadata: Metadata = { title: 'Sign in' }
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next)
  if (await getViewer()) redirect(next)
  return (
    <PlainShell>
      <h1 className="display mb-4 text-[clamp(36px,10vw,48px)] leading-[.98]">Sign In To Your League</h1>
      <LoginForm next={next} sentTo={(await cookies()).get(SIGN_IN_COOKIE)?.value} />
    </PlainShell>
  )
}
