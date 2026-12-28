import type { Metadata } from 'next'
import Link from 'next/link'
import { saveUpdates, updateDetails, updateJoining, updateMoney } from '@/app/actions'
import { Intro, ManagerPage, SlugField } from '@/components/league/manager-page'
import { ActionForm, Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'
import { SectionHeader } from '@/components/ui/primitives'
import { getManagedLeague } from '@/lib/data/access'
import { toEasternInput } from '@/lib/format'
import { formValue, METHODS, readMethods } from '@/lib/payments/methods'
import { PRIZE_SPLITS } from '@/lib/scoring/standings'
import { HOST } from '@/content/host'
import { MAX_TEAMS } from '@/lib/limits'
export const metadata: Metadata = { title: 'League Settings' }

/** How the league works. The owner wants only these four here; running it day to day is in Manager Tools. */
export default async function Page({ params }: PageProps<'/l/[slug]/settings'>) {
  const { slug } = await params,
    v = await getManagedLeague(slug)
  const fee = v.league.entry_fee_cents,
    methods = new Map(readMethods(v.league.payment_methods).map((m) => [m.type, formValue(m)])),
    // Named on the form that set the league up, with no username yet.
    promised = METHODS.filter((m) => !methods.has(m.type) && v.league.payment_note?.includes(m.name)).map(
      (m) => m.name,
    ),
    split = v.league.prize_split?.join(',') ?? ''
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
      {/* On a wide screen the three short sections stack beside the long one. The last row takes up the slack. */}
      <div className="grid min-w-0 gap-x-10 gap-y-12 lg:col-span-2 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr]">
        <section className="min-w-0">
          <SectionHeader title="League Name" />
          <fieldset disabled={v.locked} className="min-w-0">
            <ActionForm action={updateDetails} submit="Save details">
              <SlugField slug={slug} />
              <Field label="League name" name="name" required maxLength={60} defaultValue={v.league.name} />
              {v.open ? (
                <Field
                  label="Earlier roster deadline, Eastern time"
                  name="lock"
                  type="datetime-local"
                  defaultValue={v.league.lock_at ? toEasternInput(v.league.lock_at) : ''}
                  hint="Leave it blank to lock rosters an hour before the first Wild Card kickoff. That’s the latest they can lock."
                />
              ) : (
                !v.locked && (
                  <p className="text-[13px] text-muted">
                    Rosters lock an hour before the first Wild Card kickoff. You can set an earlier deadline once the
                    NFL sets all 14 playoff teams.
                  </p>
                )
              )}
            </ActionForm>
          </fieldset>
        </section>
        {(!v.locked || v.previewSettings) && (
          <section className="min-w-0">
            <SectionHeader title="Who Can Join" />
            <ActionForm action={updateJoining} submit="Save">
              <SlugField slug={slug} />
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  name="open"
                  defaultChecked={v.league.joining_open}
                  className="size-[22px] shrink-0 accent-[var(--brand)]"
                />
                Let new teams join with the invite link
              </label>
              <Field
                label="Most teams allowed"
                name="max"
                type="number"
                min={2}
                max={MAX_TEAMS}
                inputMode="numeric"
                defaultValue={v.league.max_teams ?? ''}
                hint={`Up to ${MAX_TEAMS}. Leave it blank to allow that many.`}
              />
            </ActionForm>
          </section>
        )}
        <section className="min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <SectionHeader title="Entry Fee And Prizes" />
          <fieldset disabled={v.locked} className="min-w-0">
            <ActionForm action={updateMoney} submit="Save fee and prizes">
              <SlugField slug={slug} />
              <Field
                label="Entry fee per team, in dollars"
                name="fee"
                type="number"
                min={0}
                max={1000}
                step="0.01"
                inputMode="decimal"
                defaultValue={fee / 100}
                hint="Enter 0 for a free league."
              />
              <label className="block text-[14px] font-semibold">
                How the pot pays out
                <select name="split" defaultValue={split} className="field mt-1.5 font-normal">
                  {PRIZE_SPLITS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="space-y-4 border-t border-border pt-4">
                <legend className="sr-only">How players pay you</legend>
                <p className="text-[14.5px] leading-relaxed text-muted">
                  <strong className="text-text">How players pay you.</strong> Fill in any you use. New teams see them
                  when they join, and each one shows up on your league’s payment page.
                </p>
                <Link
                  href={`/l/${slug}/pay`}
                  className="tap-target inline-flex items-center text-[14.5px] font-semibold text-brand underline"
                >
                  See the payment page
                </Link>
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
                <Notice tone="warn">
                  Venmo’s and PayPal’s rules don’t allow entry fees with prizes unless they’ve approved it, so they
                  could limit an account that collects them.
                </Notice>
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
            </ActionForm>
          </fieldset>
        </section>

        <section className="min-w-0">
          <SectionHeader title="League Updates" />
          <Intro>Choose which updates your league gets. You can change this at any time.</Intro>
          <ActionForm action={saveUpdates} submit="Save updates">
            <SlugField slug={slug} />
            <fieldset className="space-y-1">
              <legend className="sr-only">League updates</legend>
              {(
                [
                  ['both', 'Both', `${HOST.first}’s automatic recap after each round, plus any message you send.`],
                  ['auto', 'Only automatic', `${HOST.first}’s recap after each round. You can’t send messages.`],
                  ['manual', 'Only mine', `No automatic recaps. ${HOST.first} takes the postseason off.`],
                ] as const
              ).map(([value, title, text]) => (
                <label key={value} className="flex min-h-11 cursor-pointer gap-3 py-1.5 text-[15px] leading-snug">
                  <input
                    type="radio"
                    name="updates"
                    value={value}
                    defaultChecked={v.updates === value}
                    className="mt-0.5 size-[20px] shrink-0 accent-[var(--brand)]"
                  />
                  <span>
                    <span className="font-semibold">{title}</span>
                    <span className="block text-[14px] text-muted">{text}</span>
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
