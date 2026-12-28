import type { Metadata } from 'next'
import Link from 'next/link'
import { saveUpdates, updateDetails, updateJoining, updatePayments } from '@/app/actions'
import { FeeAndPrizes } from '@/components/league/fee-and-prizes'
import { Intro, ManagerPage, SlugField } from '@/components/league/manager-page'
import { CopyIcon } from '@/components/payments/copy-value'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'
import { SectionHeader } from '@/components/ui/primitives'
import { getManagedLeague } from '@/lib/data/access'
import { toEasternInput } from '@/lib/format'
import { formValue, METHODS, readMethods } from '@/lib/payments/methods'
import { prizeSplit } from '@/lib/scoring/standings'
import { HOST } from '@/content/host'
import { MAX_TEAMS, TEAM_LIMITS } from '@/lib/limits'
export const metadata: Metadata = { title: 'League Settings' }

/** How the league works. The owner chose what belongs here; running it day to day is in Manager Tools. */
export default async function Page({ params }: PageProps<'/l/[slug]/settings'>) {
  const { slug } = await params,
    v = await getManagedLeague(slug)
  const fee = v.league.entry_fee_cents,
    methods = new Map(readMethods(v.league.payment_methods).map((m) => [m.type, formValue(m)])),
    // Named on the form that set the league up, with no username yet.
    promised = METHODS.filter((m) => !methods.has(m.type) && v.league.payment_note?.includes(m.name)).map(
      (m) => m.name,
    ),
    max = v.league.max_teams ?? MAX_TEAMS,
    split = prizeSplit(fee * v.entries.length, v.league.prize_split).join(',')
  return (
    <ManagerPage
      v={v}
      title="League Settings"
      started={
        <>
          <strong>The league has started, so its settings are locked.</strong> The name, entry fee and prizes stay as
          they were at the deadline. You can still choose which updates your league gets.
        </>
      }
    >
      {/* On a wide screen the three short sections stack beside the money. The last row takes up the slack. */}
      <div className="grid min-w-0 gap-x-10 gap-y-12 lg:col-span-2 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr]">
        <section className="min-w-0">
          <SectionHeader title="League Name" />
          <fieldset disabled={v.locked} className="min-w-0">
            <ActionForm action={updateDetails} submit="Save League Name">
              <SlugField slug={slug} />
              <Field label="League name" name="name" required maxLength={60} defaultValue={v.league.name} />
            </ActionForm>
            {v.open ? (
              <ActionForm action={updateDetails} submit="Save Deadline" className="mt-6 space-y-4">
                <SlugField slug={slug} />
                <input type="hidden" name="name" value={v.league.name} />
                <Field
                  label="Earlier roster deadline, Eastern time"
                  name="lock"
                  type="datetime-local"
                  defaultValue={v.league.lock_at ? toEasternInput(v.league.lock_at) : ''}
                  hint="Leave it blank to lock rosters an hour before the first Wild Card kickoff. That’s the latest they can lock."
                />
              </ActionForm>
            ) : (
              !v.locked && (
                <p className="mt-4 text-[13px] text-muted">
                  Rosters lock an hour before the first Wild Card kickoff. You can set an earlier deadline once the NFL
                  sets all 14 playoff teams.
                </p>
              )
            )}
          </fieldset>
        </section>
        {(!v.locked || v.previewSettings) && (
          <section className="min-w-0">
            <SectionHeader title="Who Can Join" />
            <ActionForm action={updateJoining} submit="Save">
              <SlugField slug={slug} />
              <label className="block text-[14px] font-semibold">
                Maximum Number Of Teams Allowed
                <select name="max" defaultValue={max} className="field mt-1.5 font-normal">
                  {(TEAM_LIMITS.includes(max) ? TEAM_LIMITS : [...TEAM_LIMITS, max].sort((a, b) => a - b)).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            </ActionForm>
          </section>
        )}
        <div className="min-w-0 space-y-12 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <section>
            <SectionHeader title="Entry Fee And Prizes" />
            <fieldset disabled={v.locked} className="min-w-0">
              <FeeAndPrizes slug={slug} feeCents={fee} split={split} teams={max} />
            </fieldset>
          </section>
          <section>
            <SectionHeader title="How Players Pay You" />
            <Intro>
              Fill in any you use. New teams see them when they join, and each one shows up on your league’s payment
              page.
            </Intro>
            {/* The link and its copy button stay on after the league starts, so only the fields and Save switch off. */}
            <ActionForm action={updatePayments} submit="Save Payment Details" disabled={v.locked}>
              <fieldset disabled={v.locked} className="min-w-0 space-y-4">
                <SlugField slug={slug} />
                {fee > 0 && !methods.size && !v.league.payment_note && !v.previewSettings && (
                  <Notice tone="error">
                    <strong>Add at least one way to pay.</strong> Right now, new teams are told to ask you how.
                  </Notice>
                )}
                {fee > 0 && promised.length > 0 && !v.previewSettings && (
                  <Notice tone="warn">
                    <strong>Add your {promised.join(', ')} details.</strong> Your league says people can pay that way,
                    but not where to send it.
                  </Notice>
                )}
                {METHODS.map((m) => (
                  <Field
                    key={m.type}
                    label={m.label}
                    name={m.type}
                    placeholder={m.placeholder}
                    hint={m.hint}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    defaultValue={methods.get(m.type) ?? ''}
                  />
                ))}
                <Field
                  label="Anything else they should know"
                  name="note"
                  multiline
                  maxLength={300}
                  defaultValue={v.league.payment_note ?? ''}
                  placeholder="Cash is fine too. Find me at the family party."
                />
              </fieldset>
              {/* A free league has no payment page to see. */}
              {fee > 0 && (
                <div className="flex flex-wrap items-center gap-x-1.5">
                  <Link
                    href={`/l/${slug}/pay`}
                    className="tap-target inline-flex items-center text-[14.5px] font-semibold text-brand underline"
                  >
                    View Your League’s Payment Page
                  </Link>
                  <CopyIcon
                    text={`${process.env.NEXT_PUBLIC_APP_URL ?? ''}/l/${slug}/pay`}
                    what="the link to your league’s payment page"
                  />
                </div>
              )}
            </ActionForm>
          </section>
        </div>

        <section className="min-w-0">
          <SectionHeader title="Weekly Updates" />
          <Intro>
            Most leagues like to receive weekly updates to share who’s in the lead and who has some catching up to do
            after each round. Use this section to customize your league’s weekly updates.
          </Intro>
          <ActionForm action={saveUpdates} submit="Save Weekly Updates">
            <SlugField slug={slug} />
            <fieldset className="space-y-1">
              <legend className="sr-only">Weekly updates</legend>
              {(
                [
                  ['auto', 'Automatic Updates', `Get weekly updates from our fictitious sportscaster, ${HOST.name}.`],
                  ['manual', 'Manual Updates', 'Write your own updates whenever you like.'],
                  ['both', 'Both', `Get ${HOST.first}’s weekly updates, and write your own too.`],
                ] as const
              ).map(([value, title, text]) => (
                <label key={value} className="flex min-h-11 cursor-pointer gap-3 py-1.5 text-[15px] leading-snug">
                  <input
                    type="radio"
                    name="updates"
                    value={value}
                    defaultChecked={v.updates === value}
                    aria-labelledby={`updates-${value}`}
                    aria-describedby={`updates-${value}-text`}
                    className="mt-0.5 size-[20px] shrink-0 accent-[var(--brand)]"
                  />
                  <span>
                    <span id={`updates-${value}`} className="font-semibold">
                      {title}
                    </span>
                    {value === 'auto' && (
                      // A new tab, so nothing half filled in on this page is lost. The margins keep its
                      // finger-sized tap area from pushing the lines apart.
                      <>
                        {' '}
                        <span className="whitespace-nowrap">
                          (
                          <a
                            href="/example-update"
                            target="_blank"
                            rel="noopener"
                            className="tap-target -my-3 inline-flex items-center font-semibold text-brand underline"
                          >
                            See An Example<span className="sr-only"> (opens in a new tab)</span>
                          </a>
                          )
                        </span>
                      </>
                    )}
                    <span id={`updates-${value}-text`} className="block text-[14px] text-muted">
                      {text}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          </ActionForm>
        </section>
      </div>
    </ManagerPage>
  )
}
