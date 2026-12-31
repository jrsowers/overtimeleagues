'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { DEMO_PAGE, isDemoHome } from '@/lib/demo'
import { adFrom, type VisitStep } from '@/lib/visit'

const sent = new Set<string>()
let last: Promise<unknown> = Promise.resolve()
/** Reports a step once per page load. One at a time, because each answer updates the cookie the next one reads. */
export function countStep(step: VisitStep) {
  const ad = adFrom(window.location.search),
    key = `${step} ${ad}`
  if (sent.has(key)) return
  sent.add(key)
  last = last.then(() =>
    fetch('/api/visit', { method: 'POST', body: JSON.stringify({ step, ad }), keepalive: true }).catch(() => {}),
  )
}
/** On every page. Works out which step a page stands for; the page's address itself is never sent. */
export function VisitCounter() {
  const pathname = usePathname()
  useEffect(() => {
    // The demo's front page shows the builder, so ask the address bar and not the router.
    const { host, pathname: path } = window.location
    countStep(path === '/start' ? 'form' : path === DEMO_PAGE || isDemoHome(host, path) ? 'builder' : 'visit')
  }, [pathname])
  return null
}
