'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Lock, Menu, X } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { signOut } from '@/app/actions'
import { DEMO_HREF, DEMO_PAGE, DEMO_SITE, DEMO_SLUG } from '@/lib/demo'
import { LeagueSwitcher, type SwitchLeague } from './league-switcher'
import { SITE_LINKS } from '@/components/site-links'
import { leagueNav } from './nav-items'

/** The main site's address, for links out of a demo that lives at its own. */
const outOf = (slug: string) => (slug === DEMO_SLUG && DEMO_SITE ? (process.env.NEXT_PUBLIC_APP_URL ?? '') : '')
interface Props {
  slug: string
  leagueName: string
  manages: boolean
  settings: boolean
  /** Off when the League Manager writes every update. */ blitz: boolean
  signedIn: boolean
  /** Every league this person is in or runs. */ leagues: SwitchLeague[]
}

/** Left rail on desktop; top bar with a slide-in panel on smaller screens. */
export function SideNav(p: Props) {
  const pathname = usePathname(),
    [openedOn, setOpenedOn] = useState<string | null>(null),
    open = openedOn === pathname
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpenedOn(null)
      },
      prev = document.body.style.overflow
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])
  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-y-0 left-0 z-40 hidden w-56 flex-col overflow-y-auto border-r border-white/8 bg-rail lg:flex"
      >
        <Link
          href={`${outOf(p.slug)}/`}
          className="block px-4 pb-2 pt-6 text-rail-text transition-opacity hover:opacity-85"
        >
          <Logo height={46} className="h-auto w-full" />
        </Link>
        <Items {...p} pathname={pathname} />
      </nav>
      <header
        data-tour-edge="top"
        className="fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-3 border-b border-white/8 bg-rail px-3 pt-[env(safe-area-inset-top)] lg:hidden"
      >
        <Link href={`${outOf(p.slug)}/`} className="tap-target flex items-center text-rail-text">
          <Logo height={30} />
        </Link>
        <button
          type="button"
          onClick={() => setOpenedOn(open ? null : pathname)}
          aria-expanded={open}
          aria-controls="mobile-nav-panel"
          aria-label={open ? 'Close menu' : 'Open menu'}
          className="tap-target -mr-1 my-1 flex items-center justify-center rounded-md px-2 text-rail-text hover:bg-white/8"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>
      {open && (
        <div aria-hidden onClick={() => setOpenedOn(null)} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
      )}
      <nav
        id="mobile-nav-panel"
        aria-label="Menu"
        hidden={!open}
        className={`fixed inset-y-0 right-0 z-50 w-[80%] max-w-xs flex-col overflow-y-auto border-l border-white/8 bg-rail pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] lg:hidden ${open ? 'flex' : ''}`}
      >
        <div className="flex items-center justify-between px-4 py-2">
          <span className="eyebrow !text-rail-muted">Menu</span>
          <button
            type="button"
            onClick={() => setOpenedOn(null)}
            aria-label="Close menu"
            className="tap-target flex items-center justify-center rounded-md px-2 text-rail-text hover:bg-white/8"
          >
            <X size={20} />
          </button>
        </div>
        <Items {...p} pathname={pathname} />
      </nav>
    </>
  )
}

function Items({
  slug,
  leagueName,
  manages,
  settings,
  blitz,
  signedIn,
  leagues,
  pathname,
}: Props & { pathname: string }) {
  const quiet =
    'tap-target flex w-full items-center rounded-md px-2.5 text-[13px] text-rail-text/75 hover:bg-white/6 hover:text-rail-text'
  return (
    <>
      {signedIn ? (
        <LeagueSwitcher slug={slug} leagueName={leagueName} leagues={leagues} pathname={pathname} />
      ) : (
        <div className="mt-5 px-4">
          <div className="eyebrow !text-rail-muted">League</div>
          <div className="mt-1 break-words text-[15px] font-semibold leading-snug text-rail-text">{leagueName}</div>
        </div>
      )}
      <ul className="mt-5 flex-1 space-y-0.5 px-2">
        {leagueNav(slug, { manages, settings, blitz }).map(({ href, label, icon: Icon }) => {
          const row = 'tap-target flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[14px] font-medium',
            here = 'bg-accent text-accent-ink'
          if (outOf(slug))
            return (
              <li key={href}>
                {href === DEMO_PAGE ? (
                  <a href={DEMO_HREF} aria-current="page" className={`${row} ${here}`}>
                    <Icon size={16} className="shrink-0" />
                    <span>{label}</span>
                  </a>
                ) : (
                  <span aria-disabled className={`${row} cursor-not-allowed select-none text-rail-text/45`}>
                    <Icon size={16} className="shrink-0" />
                    <span>{label}</span>
                    <Lock size={14} aria-hidden className="ml-auto shrink-0" />
                    <span className="sr-only">Locked in the demo</span>
                  </span>
                )}
              </li>
            )
          const active =
            href === `/l/${slug}` ? pathname === href || pathname.startsWith(`${href}/team`) : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`${row} transition-colors ${active ? here : 'text-rail-text/85 hover:bg-white/6 hover:text-rail-text'}`}
              >
                <Icon size={16} className="shrink-0" />
                <span>{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="mt-6 border-t border-white/8 px-2 py-3">
        <Link href={`${outOf(slug)}/feedback`} className={quiet}>
          Send Feedback
        </Link>
        {signedIn ? (
          <>
            <Link href="/dashboard" className={quiet}>
              Your Dashboard
            </Link>
            <form action={signOut}>
              <button className={quiet}>Sign Out</button>
            </form>
          </>
        ) : outOf(slug) ? (
          // Signing in happens on the main site, so this one can't tell whether they already have.
          <>
            <a href={`${outOf(slug)}/dashboard`} className={quiet}>
              Your Dashboard
            </a>
            <a href={`${outOf(slug)}/start`} className={quiet}>
              Start A League
            </a>
          </>
        ) : (
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={quiet}>
            Sign in
          </Link>
        )}
        <div className="flex">
          {SITE_LINKS.filter(([href]) => href !== '/feedback').map(([href, label]) => (
            <Link key={href} href={`${outOf(slug)}${href}`} className={quiet}>
              {label}
            </Link>
          ))}
        </div>
      </div>
    </>
  )
}
