import { DEMO_HREF } from '@/lib/demo'

/** Shown until the NFL's playoff field is set, which is when the roster builder opens by itself. The owner's words. */
export const SeedsNotice = () => (
  <div role="status" className="rounded-lg border border-brand/30 bg-brand-soft px-4 py-4 sm:px-5">
    <p className="text-[17px] font-semibold leading-snug">
      Overtime Leagues don’t start until the NFL playoff seeds are locked in!
    </p>
    <p className="mt-1.5 text-[15px] leading-relaxed">
      While you’re waiting, feel free to test out the roster building experience in our{' '}
      <a className="tap-target inline-flex items-center font-semibold underline" href={DEMO_HREF}>
        demo league
      </a>
      .
    </p>
  </div>
)
