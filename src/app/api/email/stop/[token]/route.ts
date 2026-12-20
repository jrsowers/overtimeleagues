import { NextResponse } from 'next/server'
import { saveRecapEmails } from '@/lib/data/recap-emails'

/** The unsubscribe button built into Gmail and Apple Mail posts here. */
export async function POST(_: Request, { params }: RouteContext<'/api/email/stop/[token]'>) {
  return NextResponse.json({ ok: await saveRecapEmails((await params).token, false) })
}
/** Some mail apps open the address instead. That only shows the page with the button. */
export async function GET(request: Request, { params }: RouteContext<'/api/email/stop/[token]'>) {
  return NextResponse.redirect(new URL(`/email/${encodeURIComponent((await params).token)}`, request.url), 303)
}
