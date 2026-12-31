import Link from 'next/link'

/** At the bottom of pages outside a league, and of the menu inside one. Reddit's ad review looks for them. */
export const SITE_LINKS = [
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms'],
  ['/feedback', 'Contact'],
] as const
export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={className}>
      <nav aria-label="Site" className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-3 px-4 py-3">
        {SITE_LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="tap-target inline-flex items-center justify-center px-2 text-[14px] hover:underline"
          >
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  )
}
