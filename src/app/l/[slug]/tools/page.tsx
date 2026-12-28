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
  sendMessage,
} from '@/app/actions'
import { InviteShare } from '@/components/league/invite-share'
import { Intro, ManagerPage, SlugField } from '@/components/league/manager-page'
import { PaymentCell } from '@/components/payments/payment-cell'
import { kickoffText } from '@/components/payments/payment-notice'
import { ActionForm, ConfirmButton, Field } from '@/components/ui/form'
import { SectionHeader, Tag } from '@/components/ui/primitives'
import { getCommishData, getLeague, getRecaps } from '@/lib/data/access'
import { fmtDateTime, money } from '@/lib/format'
import { roundName } from '@/lib/season/config'
import { MESSAGES_PER_LEAGUE } from '@/lib/limits'
export const metadata: Metadata = { title: 'League Manager Tools' }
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

/** Running the league: people, money coming in and messages. How the league works is in League Settings. */
export default async function Page({ params }: PageProps<'/l/[slug]/tools'>) {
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
    pay = new Map(data.payments.map((p) => [p.id, p]))
  return (
    <ManagerPage
      v={v}
      title="League Manager Tools"
      started={
        <>
          <strong>The league has started, so its teams are locked.</strong> You can still message the league
          {fee > 0 && ' and record a payment that reached you in time'}.
        </>
      }
    >
      {!v.locked && (
        <section className="min-w-0 lg:col-span-2">
          <SectionHeader title="Invite People" />
          <Intro>
            Send this link to anyone you want in the league. They sign in with their email, name their team and they’re
            in. It works until rosters lock, unless you stop new teams from joining in{' '}
            <Link
              href={`/l/${slug}/settings`}
              className="tap-target inline-flex items-center font-semibold text-brand underline"
            >
              League Settings
            </Link>
            .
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
          title="Teams And Payments"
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
        <SectionHeader title="Message The League" />
        {!data.canMessage ? (
          <Intro>Messages are turned off for your account. Your league keeps running as normal.</Intro>
        ) : v.updates === 'auto' ? (
          <Intro>
            This league only gets automatic updates, so messages are off. To write your own, choose “Both” or “Only
            mine” in{' '}
            <Link
              href={`/l/${slug}/settings`}
              className="tap-target inline-flex items-center font-semibold text-brand underline"
            >
              League Settings
            </Link>
            .
          </Intro>
        ) : (
          <>
            <Intro>
              Goes by email to {data.reach.on} {data.reach.on === 1 ? 'person' : 'people'} with a team, and stays on the{' '}
              {v.updates === 'manual' ? 'League Updates' : 'Weekly Recaps'} page.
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
        <section className="min-w-0">
          <SectionHeader title="League Log" />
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
      </div>

      {recaps.length > 0 && (
        <section className="min-w-0">
          <SectionHeader title="Recap Notes" />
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

      {v.over && (
        <section className="min-w-0">
          <SectionHeader title={v.league.finalized_at ? 'League Closed' : 'Close The League'} />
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
          <SectionHeader title="Delete This League" />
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
    </ManagerPage>
  )
}
