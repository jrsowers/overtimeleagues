import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import {
  addAdjustment,
  finalizeLeague,
  removeAdjustment,
  removeEntry,
  resetInvite,
  saveNote,
  togglePaid,
  updateLeague,
} from '@/app/actions'
import { ActionForm, ConfirmButton, CopyButton, Field, Submit } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page'
import { SectionHeader, Tag } from '@/components/ui/primitives'
import { getCommishData, getLeague, getRecaps } from '@/lib/data/access'
import { fmtDateTime, money } from '@/lib/format'
import { ROUNDS, roundName } from '@/lib/season/config'
export const metadata: Metadata = { title: 'Commissioner' }
const ACTIONS: Record<string, string> = {
  'roster.submit': 'Roster submitted',
  'roster.override': 'Roster corrected by commissioner',
  'payment.marked': 'Payment marked',
  'payment.unmarked': 'Payment unmarked',
  'team.removed': 'Team removed',
  'invite.reset': 'Invite link replaced',
  'league.updated': 'League settings changed',
  'score.adjusted': 'Score adjusted',
  'score.adjustment.removed': 'Score adjustment removed',
  'recap.note': 'Recap note saved',
  'league.finalized': 'League closed',
  'league.reopened': 'League reopened',
}

const SlugField = ({ slug }: { slug: string }) => <input type="hidden" name="slug" value={slug} />

export default async function Page({ params }: PageProps<'/l/[slug]/commish'>) {
  const { slug } = await params,
    data = await getCommishData(slug),
    v = await getLeague(slug),
    recaps = await getRecaps(v.league.id),
    h = await headers()
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`,
    link = `${origin}/join/${data.invite}`,
    fee = v.league.entry_fee_cents,
    paid = v.entries.filter((e) => e.paid).length,
    names = new Map(v.entries.map((e) => [e.id, e.team_name]))
  return (
    <>
      <PageHeader eyebrow={v.league.name} title="Commissioner" />
      <div className="grid gap-10 lg:grid-cols-2">
        {!v.locked && (
          <section className="lg:col-span-2">
            <SectionHeader title="Invite people" />
            <p className="mb-3 text-[14.5px] text-muted">Anyone with this link can join until rosters lock.</p>
            <div className="flex flex-wrap items-start gap-3">
              <code className="min-w-0 flex-1 break-all rounded-md border border-border bg-surface px-3 py-3 text-[13px]">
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
        <section className="lg:col-span-2">
          <SectionHeader
            title="Teams"
            action={
              fee > 0 ? (
                <span className="text-[14px] text-muted">
                  {paid} of {v.entries.length} paid, {money(paid * fee)} collected
                </span>
              ) : undefined
            }
          />
          <ul>
            {v.entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border py-2.5">
                <div className="min-w-[180px] flex-1">
                  <div className="break-words font-semibold">{e.team_name}</div>
                  <div className="text-[13px] text-muted">{e.manager_name}</div>
                </div>
                {e.submitted ? <Tag tone="live">Roster in</Tag> : <Tag tone="warn">No roster</Tag>}
                {fee > 0 && (
                  <form action={togglePaid}>
                    <SlugField slug={slug} />
                    <input type="hidden" name="entry" value={e.id} />
                    <Submit className={`btn ${e.paid ? '' : 'btn-quiet'}`} pendingLabel="Saving…">
                      {e.paid ? 'Paid' : 'Mark paid'}
                    </Submit>
                  </form>
                )}
                {v.locked ? (
                  !v.league.finalized_at && (
                    <Link className="btn btn-quiet" href={`/l/${slug}/commish/roster/${e.id}`}>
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
        <section>
          <SectionHeader title="Settings" />
          <ActionForm action={updateLeague} submit="Save settings">
            <SlugField slug={slug} />
            <Field label="League name" name="name" required maxLength={60} defaultValue={v.league.name} />
            <Field
              label="Entry fee per team, in dollars"
              name="fee"
              type="number"
              min={0}
              max={1000}
              inputMode="decimal"
              defaultValue={fee / 100}
            />
            <Field
              label="How to pay you"
              name="note"
              multiline
              maxLength={300}
              defaultValue={v.league.payment_note ?? ''}
            />
          </ActionForm>
        </section>
        {v.locked && (
          <section>
            <SectionHeader title="Adjust a score" />
            <p className="mb-3 text-[14.5px] text-muted">
              For fixing an error the stats got wrong. Everyone can see the reason.
            </p>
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
        {recaps.map((r) => (
          <section key={r.id}>
            <SectionHeader title={`${roundName(r.round)} recap`} />
            <ActionForm action={saveNote} submit="Save note">
              <SlugField slug={slug} />
              <input type="hidden" name="round" value={r.round} />
              <Field
                label="Your note"
                name="note"
                multiline
                maxLength={5000}
                defaultValue={r.commissioner_note ?? ''}
                hint="Appears at the top of the recap."
              />
            </ActionForm>
          </section>
        ))}
        {v.over && (
          <section>
            <SectionHeader title={v.league.finalized_at ? 'League closed' : 'Close the league'} />
            <p className="mb-3 text-[14.5px] text-muted">
              {v.league.finalized_at
                ? 'The standings are marked final.'
                : 'Wait a day or two after the Super Bowl for stat corrections, then mark the standings final.'}
            </p>
            <form action={finalizeLeague}>
              <SlugField slug={slug} />
              <ConfirmButton confirm={v.league.finalized_at ? 'Reopen' : 'Mark final'}>
                {v.league.finalized_at ? 'Reopen league' : 'Mark standings final'}
              </ConfirmButton>
            </form>
          </section>
        )}
        <section>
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
      </div>
    </>
  )
}
