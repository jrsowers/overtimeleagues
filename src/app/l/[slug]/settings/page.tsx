import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import {
  addAdjustment,
  deleteLeague,
  finalizeLeague,
  removeAdjustment,
  removeEntry,
  resetInvite,
  saveNote,
  updateDetails,
  updateJoining,
  updateMoney,
} from '@/app/actions'
import { PaymentCell } from '@/components/payments/payment-cell'
import { kickoffText } from '@/components/payments/payment-notice'
import { ActionForm, ConfirmButton, CopyButton, Field, Submit } from '@/components/ui/form'
import { Notice, PageHeader } from '@/components/ui/page'
import { SectionHeader, Tag } from '@/components/ui/primitives'
import { getCommishData, getLeague, getRecaps } from '@/lib/data/access'
import { fmtDateTime, money, toEasternInput } from '@/lib/format'
import { formValue, METHODS, readMethods } from '@/lib/payments/methods'
import { PRIZE_SPLITS } from '@/lib/scoring/standings'
import { ROUNDS, roundName } from '@/lib/season/config'
export const metadata: Metadata = { title: 'League Settings' }
const ACTIONS: Record<string, string> = {
  'roster.submit': 'Roster submitted',
  'roster.override': 'Roster corrected by League Manager',
  'payment.marked': 'Payment recorded',
  'payment.late': 'Payment recorded after kickoff',
  'payment.unmarked': 'Payment removed',
  'team.removed': 'Team removed',
  'invite.reset': 'Invite link replaced',
  'league.updated': 'League details changed',
  'league.money': 'Entry fee, payment or prizes changed',
  'league.joining': 'Joining rules changed',
  'score.adjusted': 'Score adjusted',
  'score.adjustment.removed': 'Score adjustment removed',
  'recap.note': 'Recap note saved',
  'league.finalized': 'League closed',
  'league.reopened': 'League reopened',
}

const SlugField = ({ slug }: { slug: string }) => <input type="hidden" name="slug" value={slug} />
const Intro = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-4 text-[14.5px] leading-relaxed text-muted">{children}</p>
)

export default async function Page({ params }: PageProps<'/l/[slug]/settings'>) {
  const { slug } = await params,
    data = await getCommishData(slug),
    v = await getLeague(slug),
    recaps = await getRecaps(v.league.id),
    h = await headers()
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`,
    link = `${origin}/join/${data.invite}`,
    fee = v.league.entry_fee_cents,
    paid = v.entries.filter((e) => e.paid).length,
    owing = v.entries.length - paid,
    names = new Map(v.entries.map((e) => [e.id, e.team_name])),
    pay = new Map(data.payments.map((p) => [p.id, p])),
    methods = new Map(readMethods(v.league.payment_methods).map((m) => [m.type, formValue(m)])),
    split = v.league.prize_split?.join(',') ?? ''
  return (
    <>
      <PageHeader eyebrow={v.league.name} title="League Settings">
        {v.previewSettings ? undefined : 'Only you, the League Manager, can see this page.'}
      </PageHeader>
      {v.previewSettings && (
        <div className="mb-8">
          <Notice>
            <strong>This is a preview.</strong> It shows what a League Manager sees. Nothing here can be changed in the
            demo league.
          </Notice>
        </div>
      )}
      <fieldset disabled={v.previewSettings} className="grid min-w-0 gap-x-10 gap-y-12 lg:grid-cols-2">
        {(!v.locked || v.previewSettings) && (
          <section className="min-w-0 lg:col-span-2">
            <SectionHeader title="Invite people" />
            <Intro>Anyone with this link can join until rosters lock, unless you close the league below.</Intro>
            <div className="flex flex-wrap items-start gap-3">
              <code className="min-w-0 flex-1 basis-64 break-all rounded-md border border-border bg-surface px-3 py-3 text-[13px]">
                {link}
              </code>
              <CopyButton text={link}>Copy link</CopyButton>
              <form action={resetInvite}>
                <SlugField slug={slug} />
                <ConfirmButton confirm="Replace it, the old link stops working">New link</ConfirmButton>
              </form>
            </div>
          </section>
        )}

        <section className="min-w-0 lg:col-span-2">
          <SectionHeader
            title="Teams and payments"
            action={
              fee > 0 ? (
                <span className="text-[14px] text-muted">
                  {paid} of {v.entries.length} paid, {money(paid * fee)} collected
                </span>
              ) : undefined
            }
          />
          {fee > 0 &&
            (v.paymentsClosed ? (
              <Intro>
                Payments closed at kickoff. A team with no payment recorded isn’t eligible and doesn’t score. If someone
                did pay you in time, record it now and their roster counts again.
              </Intro>
            ) : (
              <Intro>
                Record every payment here, including cash and anything sent to you outside this site.{' '}
                <strong className="text-text">
                  A team that isn’t recorded as paid before {kickoffText(v.season.first_kickoff, v.season.teams_set_at)}{' '}
                  is not eligible.
                </strong>
                {owing > 0 && ` ${owing} still ${owing === 1 ? 'owes' : 'owe'} ${money(fee)}.`}
              </Intro>
            ))}
          <ul>
            {v.entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border py-2.5">
                <div className="min-w-[180px] flex-1">
                  <div className="break-words font-semibold">{e.team_name}</div>
                  <div className="text-[13px] text-muted">{e.manager_name}</div>
                </div>
                {e.submitted ? <Tag tone="live">Roster in</Tag> : <Tag tone="warn">No roster</Tag>}
                {fee > 0 && (
                  <PaymentCell
                    slug={slug}
                    entryId={e.id}
                    team={e.team_name}
                    paid={e.paid}
                    record={pay.get(e.id) ?? null}
                    closed={v.paymentsClosed}
                    final={!!v.league.finalized_at}
                  />
                )}
                {v.locked ? (
                  !v.league.finalized_at &&
                  !v.previewSettings && (
                    <Link className="btn btn-quiet" href={`/l/${slug}/settings/roster/${e.id}`}>
                      Correct roster
                    </Link>
                  )
                ) : (
                  <form action={removeEntry}>
                    <SlugField slug={slug} />
                    <input type="hidden" name="entry" value={e.id} />
                    <ConfirmButton confirm="Remove for good">Remove</ConfirmButton>
                  </form>
                )}
              </li>
            ))}
            {!v.entries.length && <li className="py-3 text-[14.5px] text-muted">Nobody has joined yet.</li>}
          </ul>
        </section>

        <section className="min-w-0">
          <SectionHeader title="Entry fee and prizes" />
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
              readOnly={v.locked}
              hint={v.locked ? 'Locked with the rosters.' : 'Enter 0 for a free league.'}
            />
            <label className="block text-[14px] font-semibold">
              How the pot pays out
              <select name="split" defaultValue={split} disabled={v.locked} className="field mt-1.5 font-normal">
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
                <strong className="text-text">How players pay you.</strong> Fill in any you use. New teams see them when
                they join, and each one shows up on your league’s payment page.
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
              <Notice tone="warn">
                Venmo’s and PayPal’s rules don’t allow entry fees with prizes unless they’ve approved it, so they could
                limit an account that collects them.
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
        </section>

        <div className="min-w-0 space-y-12">
          <section>
            <SectionHeader title="League details" />
            <ActionForm action={updateDetails} submit="Save details">
              <SlugField slug={slug} />
              <Field label="League name" name="name" required maxLength={60} defaultValue={v.league.name} />
              <Field
                label="Announcement"
                name="announcement"
                multiline
                maxLength={500}
                defaultValue={v.league.announcement ?? ''}
                hint="Shows at the top of the Leaderboard for everyone."
              />
              {!v.locked && (
                <Field
                  label="Earlier roster deadline, Eastern time"
                  name="lock"
                  type="datetime-local"
                  defaultValue={v.league.lock_at ? toEasternInput(v.league.lock_at) : ''}
                  hint="Leave it blank to lock rosters at the first Wild Card kickoff."
                />
              )}
            </ActionForm>
          </section>
          {(!v.locked || v.previewSettings) && (
            <section>
              <SectionHeader title="Who can join" />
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
                  max={200}
                  inputMode="numeric"
                  defaultValue={v.league.max_teams ?? ''}
                  hint="Leave it blank for no limit."
                />
              </ActionForm>
            </section>
          )}
        </div>

        {v.locked && (
          <section className="min-w-0">
            <SectionHeader title="Adjust a score" />
            <Intro>For fixing an error the stats got wrong. Everyone can see the reason.</Intro>
            <ActionForm action={addAdjustment} submit="Add adjustment">
              <SlugField slug={slug} />
              <label className="block text-[14px] font-semibold">
                Team
                <select name="entry" className="field mt-1.5 font-normal">
                  {v.entries.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.team_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[14px] font-semibold">
                Round
                <select name="round" defaultValue={v.round} className="field mt-1.5 font-normal">
                  {ROUNDS.map((r) => (
                    <option key={r.round} value={r.round}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label="Points to add or take away"
                name="points"
                type="number"
                step="0.01"
                required
                placeholder="-2"
              />
              <Field label="Reason" name="reason" required maxLength={200} />
            </ActionForm>
            {data.adjustments.length > 0 && (
              <ul className="mt-5">
                {data.adjustments.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 border-b border-border py-2 text-[14px]"
                  >
                    <span>
                      {names.get(a.entry_id)}, {roundName(a.round)}: {a.points > 0 ? '+' : ''}
                      {a.points} ({a.reason})
                    </span>
                    <form action={removeAdjustment}>
                      <SlugField slug={slug} />
                      <input type="hidden" name="id" value={a.id} />
                      <Submit className="btn btn-quiet">Undo</Submit>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {recaps.length > 0 && (
          <section className="min-w-0">
            <SectionHeader title="Recap notes" />
            <Intro>Add your own words to the top of any recap.</Intro>
            {recaps.map((r) => (
              <details key={r.id} className="border-b border-border">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-2 font-semibold">
                  {roundName(r.round)}
                  {r.commissioner_note && <Tag>Note added</Tag>}
                </summary>
                <div className="pb-4">
                  <ActionForm action={saveNote} submit="Save note">
                    <SlugField slug={slug} />
                    <input type="hidden" name="round" value={r.round} />
                    <Field
                      label="Your note"
                      name="note"
                      multiline
                      maxLength={5000}
                      defaultValue={r.commissioner_note ?? ''}
                    />
                  </ActionForm>
                </div>
              </details>
            ))}
          </section>
        )}

        <section className="min-w-0">
          <SectionHeader title="League log" />
          <ul className="text-[14px]">
            {data.log.map((l) => (
              <li key={l.id} className="flex justify-between gap-4 border-b border-border py-2">
                <span>{ACTIONS[l.action] ?? l.action}</span>
                <span className="shrink-0 text-muted">{fmtDateTime(l.created_at)}</span>
              </li>
            ))}
            {!data.log.length && <li className="text-muted">Nothing yet.</li>}
          </ul>
        </section>

        {v.over && (
          <section className="min-w-0">
            <SectionHeader title={v.league.finalized_at ? 'League closed' : 'Close the league'} />
            <Intro>
              {v.league.finalized_at
                ? 'The standings are marked final.'
                : 'Wait a day or two after the Super Bowl for stat corrections, then mark the standings final.'}
            </Intro>
            <form action={finalizeLeague}>
              <SlugField slug={slug} />
              <ConfirmButton confirm={v.league.finalized_at ? 'Reopen' : 'Mark final'}>
                {v.league.finalized_at ? 'Reopen league' : 'Mark standings final'}
              </ConfirmButton>
            </form>
          </section>
        )}

        {!v.locked && (
          <section className="min-w-0">
            <SectionHeader title="Delete this league" />
            <Intro>
              This removes the league, its teams and their rosters for good. It can’t be undone, and it isn’t possible
              after rosters lock.
            </Intro>
            <details>
              <summary className="btn btn-quiet cursor-pointer list-none">Delete league…</summary>
              <div className="mt-4">
                <ActionForm action={deleteLeague} submit="Delete for good">
                  <SlugField slug={slug} />
                  <Field label={`Type “${v.league.name}” to confirm`} name="typed" required autoComplete="off" />
                </ActionForm>
              </div>
            </details>
          </section>
        )}
      </fieldset>
    </>
  )
}
