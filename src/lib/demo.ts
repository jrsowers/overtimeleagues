/**
 * The public demo: The Replay League's roster builder, with last season's playoffs, open to
 * anyone. With NEXT_PUBLIC_DEMO_URL set it is the only page at that address, and the rest of
 * the menu is locked. Without it, the whole replay stays at /l/demo, for looking at while
 * developing.
 */
export const DEMO_SLUG = 'demo'
export const DEMO_PAGE = `/l/${DEMO_SLUG}/roster`
export const DEMO_SITE = process.env.NEXT_PUBLIC_DEMO_URL || null
export const DEMO_HREF = DEMO_SITE ?? DEMO_PAGE

const onDemo = (host: string | null, demo: string) => host === new URL(demo).host
/** The demo's front page is the builder itself, so its address stays bare. */
export const isDemoHome = (host: string | null, path: string, demo = DEMO_SITE) =>
  demo !== null && path === '/' && onDemo(host, demo)
/** Where a visitor belongs, when that isn't where they are. `main` is the main site's own address. */
export function crossSite(host: string | null, path: string, main: string | undefined, demo = DEMO_SITE) {
  if (!demo || !main || isDemoHome(host, path, demo)) return null
  if (path === `/l/${DEMO_SLUG}` || path.startsWith(`/l/${DEMO_SLUG}/`)) return demo
  return onDemo(host, demo) ? main + path : null
}
