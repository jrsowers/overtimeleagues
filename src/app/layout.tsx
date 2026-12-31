import type { Metadata, Viewport } from 'next'
import { Barlow_Condensed, Geist, Geist_Mono } from 'next/font/google'
import { VisitCounter } from '@/components/visit-counter'
import './globals.css'

const sans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const mono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })
const display = Barlow_Condensed({
  variable: '--font-barlow-condensed',
  subsets: ['latin'],
  weight: ['700', '800'],
  style: ['normal', 'italic'],
})

const title = 'Overtime Leagues',
  description = 'Fantasy football for the NFL playoffs. Pick 16 players, then ride them to the Super Bowl.'
// maximumScale is deliberately unset: people must be able to zoom.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0c1a35',
}
export const metadata: Metadata = {
  title: { default: title, template: `%s · ${title}` },
  description,
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3100'),
  openGraph: {
    title,
    description,
    siteName: title,
    type: 'website',
    images: [{ url: '/brand/og-image.png', width: 1200, height: 630, alt: title }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/brand/og-image.png'] },
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <VisitCounter />
      </body>
    </html>
  )
}
