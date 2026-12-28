import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import {
  deleteLeague,
  finalizeLeague,
  removeEntry,
  resetInvite,
  saveAnnouncement,
  saveNote,
  saveUpdates,
  sendMessage,
  updateDetails,
  updateJoining,
  updateMoney,
} from '@/app/actions'
import { InviteShare } from '@/components/league/invite-share'
import { PaymentCell } from '@/components/payments/payment-cell'
import { kickoffText } from '@/components/payments/payment-notice'
import { ActionForm, ConfirmButton, Field } from '@/components/ui/form'
import { Notice, PageHeader } from '@/components/ui/page'
import { SectionHeader, Tag } from '@/components/ui/primitives'
import { getCommishData, getLeague, getRecaps } from '@/lib/data/access'
import { fmtDateTime, money, toEasternInput } from '@/lib/format'
import { formValue, METHODS, readMethods } from '@/lib/payments/methods'
import { PRIZE_SPLITS } from '@/lib/scoring/standings'
import { roundName } from '@/lib/season/config'
import { HOST } from '@/content/host'
import { MAX_TEAMS, MESSAGES_PER_LEAGUE } from '@/lib/limits'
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
  'league.updates': 'League updates setting changed',
  'message.sent': 'Message sent to the league',
  'league.announcement': 'Announcement changed',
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
    recaps = await getRecaps(v.league),
    h = await headers()
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`,
    link = `${origin}/join/${data.invite}`,
    fee = v.league.entry_fee_cents,
    paid = v.entries.filter((e) => e.paid).length,
    owing = v.entries.length - paid,
    pay = new Map(data.payments.map((p) => [p.id, p])),
    methods = new Map(readMethods(v.league.payment_methods).map((m) => [m.type, formValue(m)])),
    // Named on the form that set the league up, with no username yet.
    promised = METHODS.filter((m) => !methods.has(m.type) && v.league.payment_note?.includes(m.name)).map(
      (m) => m.name,
    ),
    split = v.league.prize_split?.join(',') ?? ''
  return (
    <>
      <PageHeader eyebrow={v.league.name} title="League Settings">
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
          <Notice>
            <strong>The league has started, so its settings are locked.</strong> Rosters, the entry fee, prizes and
            everything else stay as they were at the deadline. You can still message the league
            {fee > 0 && ', record a payment that reached you in time'} and choose which updates it gets.
          </Notice>
        </div>
      )}
      <fieldset disabled={v.previewSettings} className="grid min-w-0 gap-x-10 gap-y-12 lg:grid-cols-2">
        {(!v.locked || v.previewSettings) && (
          <section className="min-w-0 lg:col-span-2">
            <SectionHeader title="Invite people" />
            <Intro>
              Send this link to anyone you want in the league. They sign in with their email, name their team and
              they’re in. It works until rosters lock, unless you close the league below.
            </Intro>
            <div className="flex flex-wrap items-start gap-3">
              <code className="min-w-0 flex-1 basis-64 break-all rounded-md border border-border bg-surface px-3 py-3 text-[13px]">
                {link}
              </code>
              <InviteShare link={link} league={v.league.name} />
              <form action={resetInvite}>
                <SlugField slug={slug} />
                <ConfirmButton confirm="Replace it, the old link stops working">New link</ConfirmButton>
              </form>
            </div>
            <p className="mt-3 text-[13px] text-muted">
              If the link gets around to people you don’t know, remove their teams, then make a new link. Someone you
              remove can’t come back with the same account, but they could with another email address until the link
              changes.
            </p>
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
                    locked={v.locked}
                    final={!!v.league.finalized_at}
                  />
                )}
                {!v.locked && (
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
          <SectionHeader title="Message the league" />
          {!data.canMessage ? (
            <Intro>Messages are turned off for your account. Your league keeps running as normal.</Intro>
          ) : v.updates === 'auto' ? (
            <Intro>
              This league only gets automatic updates, so messages are off. Choose “Both” or “Only mine” under League
              updates to write your own.
            </Intro>
          ) : (
            <>
              <Intro>
                Goes by email to {data.reach.on} {data.reach.on === 1 ? 'person' : 'people'} with a team, and stays on
                the {v.updates === 'manual' ? 'League Updates' : 'Weekly Recaps'} page.
                {data.reach.off > 0 &&
                  ` ${data.reach.off} ${data.reach.off === 1 ? 'person has' : 'people have'} turned league emails off, so they’ll only see it there.`}{' '}
                {v.asSuperAdmin
                  ? 'It’s signed “the Overtime Leagues team”, and nobody sees your address.'
                  : 'Replies come to your own email address.'}
              </Intro>
              <ActionForm action={sendMessage} submit="Send to everyone">
                <SlugField slug={slug} />
                {/* A new key empties the boxes once a message is sent. */}
                <div key={data.sent} className="space-y-4">
                  <Field label="Subject" name="subject" required maxLength={100} />
                  <Field
                    label="Message"
                    name="body"
                    multiline
                    rows={7}
                    required
                    maxLength={5000}
                    hint={`Up to ${MESSAGES_PER_LEAGUE} messages a day. A sent message can’t be taken back.`}
                  />
                </div>
              </ActionForm>
            </>
          )}
          {data.messages.length > 0 && (
            <ul className="mt-5 text-[14px]">
              {data.messages.map((m) => (
                <li key={m.id} className="border-t border-border py-2.5">
                  <div className="break-words font-semibold">{m.subject}</div>
                  <div className="text-muted">
                    {fmtDateTime(m.created_at)}. Emailed to {m.emailed}
                    {m.waiting > 0 && `, ${m.waiting} still to go`}.
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0">
          <SectionHeader title="League updates" />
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

        <section className="min-w-0">
          <SectionHeader title="Entry fee and prizes" />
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

        <div className="min-w-0 space-y-12">
          <section>
            <SectionHeader title="Announcement" />
            <ActionForm action={saveAnnouncement} submit="Post announcement">
              <SlugField slug={slug} />
              <Field
                label="Pinned to the top of the Leaderboard"
                name="announcement"
                multiline
                maxLength={500}
                defaultValue={v.league.announcement ?? ''}
                hint="Not emailed. Clear it to take it down."
              />
            </ActionForm>
          </section>
          <section>
            <SectionHeader title="League details" />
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
                  max={MAX_TEAMS}
                  inputMode="numeric"
                  defaultValue={v.league.max_teams ?? ''}
                  hint={`Up to ${MAX_TEAMS}. Leave it blank to allow that many.`}
                />
              </ActionForm>
            </section>
          )}
        </div>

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
