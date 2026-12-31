import type { ReactNode } from 'react'
import Link from 'next/link'
import { Logo } from '@/components/brand/logo'
import { SiteFooter } from '@/components/site-links'
import { FieldBackdrop } from './field-backdrop'
import { Eyebrow } from './primitives'

export function PageHeader({
  eyebrow,
  title,
  children,
  aside,
}: {
  eyebrow: string
  title: string
  children?: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="relative -mx-4 mb-7 overflow-hidden border-b border-border px-4 pb-6 sm:-mx-6 sm:px-6">
      <FieldBackdrop />
      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="display mt-1.5 break-words text-[40px] sm:text-[52px]">{title}</h1>
          {children && <div className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">{children}</div>}
        </div>
        {aside}
      </div>
    </header>
  )
}
/** Pages outside a league: sign in, join, create, public rules. */
export function PlainShell({
  children,
  narrow = true,
  action,
}: {
  children: ReactNode
  narrow?: boolean
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-rail pt-[env(safe-area-inset-top)] text-rail-text">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <Link href="/" className="tap-target flex items-center">
            <Logo height={36} />
          </Link>
          {action}
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-12 ${narrow ? 'max-w-xl' : 'max-w-5xl'}`}>
        {children}
      </main>
      <SiteFooter className="border-t border-border text-muted" />
    </div>
  )
}
export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn' | 'error' | 'good'
  children: ReactNode
}) {
  const c = {
    info: 'border-brand/30 bg-brand-soft',
    warn: 'border-warn/35 bg-warn-soft',
    error: 'border-loss/35 bg-loss-soft',
    good: 'border-live/35 bg-live-soft',
  }[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-3.5 py-2.5 text-[14px] leading-relaxed ${c}`}
    >
      {children}
    </div>
  )
}
