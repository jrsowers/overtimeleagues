import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/login-form'
import { PlainShell } from '@/components/ui/page'
import { getViewer } from '@/lib/data/access'
import { safeNext } from '@/lib/safe-next'
export const metadata: Metadata = { title: 'Sign in' }
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next)
  if (await getViewer()) redirect(next)
  return (
    <PlainShell>
      <h1 className="display mb-4 text-[clamp(36px,10vw,48px)] leading-[.98]">Sign In To Your League</h1>
      <LoginForm next={next} />
    </PlainShell>
  )
}
