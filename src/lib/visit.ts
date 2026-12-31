/**
 * Counts how many people each ad brings and how far they get, without knowing who anyone is.
 * One cookie holds the ad's name and the steps already counted, so nobody counts twice in 30
 * days. The database keeps daily totals and nothing else. /privacy describes all of this, so
 * change them together.
 */
export const VISIT_COOKIE = 'overtime-visit'
export const VISIT_COOKIE_AGE = 30 * 24 * 60 * 60
/** In the order people reach them. The browser reports the first four; only the server counts `asked`. */
export const VISIT_STEPS = ['visit', 'builder', 'score', 'form', 'asked'] as const
export type VisitStep = (typeof VISIT_STEPS)[number]

const adName = (v: string | null | undefined) => {
  const name = (v ?? '').toLowerCase()
  return /^[a-z0-9-]{1,40}$/.test(name) ? name : ''
}
/** The ad a link names, or blank. */
export function adFrom(search: string) {
  const q = new URLSearchParams(search)
  return adName(q.get('utm_content')) || adName(q.get('utm_source'))
}
/** What to add to the totals, and the cookie to leave behind. A new ad starts over, so each one gets its own count. */
export function nextVisit(cookie: string | undefined, step: VisitStep, from = '') {
  const m = cookie?.match(/^([a-z0-9-]{0,40})\.([0-4]{0,5})$/),
    ad = adName(from) || (m?.[1] ?? ''),
    done = m && m[1] === ad ? m[2] : '',
    // Whatever page someone lands on, they also visited.
    count = [...new Set<VisitStep>(['visit', step])].filter((s) => !done.includes(String(VISIT_STEPS.indexOf(s))))
  return { ad, count, value: `${ad}.${done}${count.map((s) => VISIT_STEPS.indexOf(s)).join('')}` }
}
