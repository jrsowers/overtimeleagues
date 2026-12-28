import { Notice, PageHeader } from '@/components/ui/page'
import type { LeagueView } from '@/lib/data/access'

/** What League Settings and Manager Tools share. `started` says what changes once rosters lock. */
export function ManagerPage({
  v,
  title,
  started,
  children,
}: {
  v: LeagueView
  title: string
  started: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <>
      <PageHeader eyebrow={v.league.name} title={title}>
        {v.previewSettings
          ? undefined
          : v.asSuperAdmin
            ? 'Only this league’s manager and you, the Super Admin, can see this page.'
            : 'Only you and the site’s Super Admin can see this page.'}
      </PageHeader>
      {v.previewSettings && (
        <div className="mb-8">
          <Notice>
            <strong>This is a preview.</strong> It shows what a League Manager sees. Nothing here can be changed in the
            demo league.
          </Notice>
        </div>
      )}
      {v.asSuperAdmin && (
        <div className="mb-8">
          <Notice tone="warn">
            <strong>You don’t run this league.</strong> You’re here as the Super Admin, and anything you change is real.
            The same locks apply to you.
          </Notice>
        </div>
      )}
      {v.locked && !v.previewSettings && (
        <div className="mb-8">
          <Notice>{started}</Notice>
        </div>
      )}
      <fieldset disabled={v.previewSettings} className="grid min-w-0 gap-x-10 gap-y-12 lg:grid-cols-2">
        {children}
      </fieldset>
    </>
  )
}
export const SlugField = ({ slug }: { slug: string }) => <input type="hidden" name="slug" value={slug} />
export const Intro = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-4 text-[14.5px] leading-relaxed text-muted">{children}</p>
)
