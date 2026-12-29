import type { Metadata } from 'next'
import Link from 'next/link'
import { Logo } from '@/components/brand/logo'
import { WatchVideo } from '@/components/intro-video'
import { Gridiron } from '@/components/ui/gridiron'

const title = 'How It Works',
  description = 'See how an Overtime League works in two minutes: one roster, no lineups, all the way to the Super Bowl.',
  shared = `${title} · Overtime Leagues`,
  image = '/video/share.jpg'
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/intro' },
  openGraph: {
    title: shared,
    description,
    url: '/intro',
    siteName: 'Overtime Leagues',
    type: 'website',
    images: [{ url: image, width: 1200, height: 630, alt: 'The season ends. The fun doesn’t.' }],
  },
  twitter: { card: 'summary_large_image', title: shared, description, images: [image] },
}

/** The intro video at an address people can share. */
export default function Page() {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#0c1a35] text-[#f5f8fd]">
      <Gridiron faint />
      <h1 className="sr-only">How It Works</h1>
      <header className="relative mx-auto w-full max-w-7xl px-4 pt-5 sm:px-8">
        <Link href="/" className="tap-target inline-flex items-center">
          <Logo className="h-9 w-auto sm:h-11" />
        </Link>
      </header>
      <div className="relative flex flex-1 flex-col items-center justify-center gap-5 px-4 py-5">
        <WatchVideo />
        <Link href="/start" className="btn btn-accent !min-h-13 !px-7 !text-[17px]">
          Start A League
        </Link>
      </div>
    </main>
  )
}
