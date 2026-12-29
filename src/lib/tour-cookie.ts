/**
 * Remembers that this browser has seen Blitz's roster builder tour, so it opens by itself only once.
 * The server sets it, because Safari throws away anything a page's own script saves after a week.
 */
export const TOUR_COOKIE = 'overtime-tour'
/** Shared by the main site and the demo, so nobody is taught twice. Anywhere else keeps its own. */
export function tourCookieDomain(host: string, main: string | undefined) {
  const site = main ? new URL(main).hostname : '',
    here = host.split(':')[0]
  return site.includes('.') && (here === site || here.endsWith(`.${site}`)) ? site : undefined
}
/** As long as browsers allow. */
export const TOUR_COOKIE_AGE = 400 * 24 * 60 * 60
