/**
 * The Replay League is the public demo: last season's playoffs, open to anyone. With
 * NEXT_PUBLIC_DEMO_URL set it lives at its own address, and `src/proxy.ts` keeps the two sites
 * apart. Without it, the demo stays at /l/demo on the main site.
 */
export const DEMO_SLUG = 'demo'
export const DEMO_SITE = process.env.NEXT_PUBLIC_DEMO_URL || null
export const demoHref = (page: '' | '/roster' = '') =>
  DEMO_SITE && !page ? DEMO_SITE : `${DEMO_SITE ?? ''}/l/${DEMO_SLUG}${page}`

/** Where a visitor belongs, when that isn't where they are. `main` is the main site's own address. */
export function crossSite(host: string | null, path: string, main: string | undefined, demo = DEMO_SITE) {
  if (!demo || !main) return null
  const inDemo = path === `/l/${DEMO_SLUG}` || path.startsWith(`/l/${DEMO_SLUG}/`)
  if (host === new URL(demo).host) return inDemo ? null : path === '/' ? `${demo}/l/${DEMO_SLUG}` : main + path
  return inDemo ? demo + path : null
}
