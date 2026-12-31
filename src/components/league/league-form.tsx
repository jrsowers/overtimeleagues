'use client'
import { AgreeLine } from '@/components/agree-line'
import { startTransition, useActionState, useEffect, useId, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { createLeague, requestLeague } from '@/app/actions'
import { Field } from '@/components/ui/form'
import { Notice } from '@/components/ui/page'
import { money as dollars } from '@/lib/format'
import type { Choice } from '@/lib/league-request'
import { AT_JOIN_CAP, MAX_TEAMS, MIN_TEAMS } from '@/lib/limits'

export interface Saved {
  proof: string
  heard: string
  league_name: string
  teams: number
  money: string
  fee_cents: number
  pay_by: string[]
  pay_other: string | null
  team_name: string | null
}
/**
 * One form, two jobs. Most people are asking to run a league, and check their answers before
 * they go. Someone already approved skips the questions about who they are and gets the league now.
 */
export function LeagueForm({
  approved,
  name,
  email,
  canPlay = true,
  heardChoices,
  payChoices,
  saved,
}: {
  approved?: boolean
  name: string
  /** Signed-in people use the address they signed in with, because that is what gets approved. */ email: string | null
  canPlay?: boolean
  heardChoices: string[]
  payChoices: Choice[]
  saved?: Saved
}) {
  const [state, run, pending] = useActionState(approved ? createLeague : requestLeague, {}),
    [review, setReview] = useState<FormData | null>(null),
    [heard, setHeard] = useState(!saved ? '' : heardChoices.includes(saved.heard) ? saved.heard : 'other'),
    [teams, setTeams] = useState(String(saved?.teams ?? MIN_TEAMS)),
    [cost, setCost] = useState(saved?.money ?? ''),
    [fee, setFee] = useState(saved?.fee_cents ? String(saved.fee_cents / 100) : ''),
    [payBy, setPayBy] = useState(saved?.pay_by ?? []),
    [playing, setPlaying] = useState(!saved ? '' : saved.team_name && canPlay ? 'yes' : 'no'),
    // Kept here so an answer survives its question being hidden and shown again.
    [typed, setTyped] = useState({
      heard: saved && !heardChoices.includes(saved.heard) ? saved.heard : '',
      pay: saved?.pay_other ?? '',
      team: saved?.team_name ?? '',
    }),
    keep = (k: keyof typeof typed) => ({
      value: typed[k],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setTyped((t) => ({ ...t, [k]: e.target.value })),
    }),
    dialog = useRef<HTMLDialogElement>(null),
    title = useRef<HTMLHeadingElement>(null),
    result = useRef<HTMLDivElement>(null)
  // An answer from the server shows at the top of the form, so take people to it.
  useEffect(() => {
    if (!state.error && !state.notice) return
    dialog.current?.close()
    result.current?.focus()
    result.current?.scrollIntoView({ block: 'center' })
  }, [state])

  if (state.notice)
    return (
      <div ref={result} tabIndex={-1} role="status" className="outline-none">
        <Notice tone="good">
          <strong>Your request is in.</strong> We’ll email you once it’s been reviewed. If you’re approved, your league
          will be set up and waiting when you sign in.
        </Notice>
      </div>
    )
  const pool = Math.round(Number(fee) * 100) * Number(teams)
  return (
    <>
      <form
        action={run}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          if (approved) return startTransition(() => run(data))
          setReview(data)
          dialog.current?.showModal()
          // Start reading at the top, not at the buttons.
          title.current?.focus()
          dialog.current?.scrollTo(0, 0)
        }}
      >
        <div ref={result} tabIndex={-1} role="alert" className="outline-none">
          {state.error && (
            <div className="mb-6">
              <Notice tone="error">{state.error}</Notice>
            </div>
          )}
        </div>
        <Section title="Your Details">
          <Field
            label="Your Name"
            name="name"
            required
            maxLength={40}
            pattern=".*\S\s+\S.*"
            title="Enter your first and last name."
            autoComplete="name"
            defaultValue={name}
            hint="First and last. It shows under your team name on the leaderboard."
          />
          {email ? (
            <div className="text-[14px]">
              <div className="font-semibold">Your Email Address</div>
              <div className="mt-1 break-all text-[16px]">{email}</div>
              <Hint>Used to let you sign in and communicate with your leaguemates.</Hint>
            </div>
          ) : (
            <Field
              label="Your Email Address"
              name="email"
              type="email"
              inputMode="email"
              required
              maxLength={200}
              autoComplete="email"
              hint="Used to let you sign in and communicate with your leaguemates."
            />
          )}
          {!approved && (
            <>
              <Field
                label="Example Of Credibility"
                name="proof"
                multiline
                required
                maxLength={500}
                defaultValue={saved?.proof}
                hint="Anything that proves you’re a real person. A social media profile, a personal website, a short note explaining why you want to start a league, etc."
              />
              <Select label="How Did You Hear About Us?" name="heard" value={heard} onChange={setHeard}>
                {heardChoices.map((h) => (
                  <option key={h}>{h}</option>
                ))}
                <option value="other">Other</option>
              </Select>
              {heard === 'other' && (
                <Field label="Tell Us Where" name="heard_other" required maxLength={120} {...keep('heard')} />
              )}
            </>
          )}
        </Section>

        <Section title="League Details">
          <Field
            label="League Name"
            name="league_name"
            required
            minLength={3}
            maxLength={60}
            defaultValue={saved?.league_name}
            hint="Don’t worry. You can change this later."
          />
          <Teams value={teams} onChange={setTeams} />
          <Select
            label="Free Or Paid?"
            name="money"
            value={cost}
            onChange={setCost}
            hint="Overtime Leagues doesn’t handle any payments or collect any transaction fees. We just point your players to the payment options you choose, and they pay you directly."
          >
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="unsure">Unsure</option>
          </Select>
          {(cost === 'paid' || cost === 'unsure') && (
            <>
              <div>
                <label htmlFor="fee" className="text-[14px] font-semibold">
                  Expected Entry Fee
                </label>
                <div className="relative mt-1.5">
                  <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-[16px] text-muted">
                    $
                  </span>
                  <input
                    id="fee"
                    name="fee"
                    type="number"
                    inputMode="numeric"
                    min={cost === 'paid' ? 1 : 0}
                    max={1000}
                    step={1}
                    required={cost === 'paid'}
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                    aria-describedby="fee-h"
                    className="field !px-7"
                  />
                  <span
                    aria-hidden
                    className="absolute inset-y-0 right-9 flex items-center text-[14px] font-medium text-muted"
                  >
                    USD
                  </span>
                </div>
                <Hint id="fee-h" live>
                  {pool > 0
                    ? `Estimated prize pool: ${dollars(pool)} (${dollars(Math.round(Number(fee) * 100))} × ${teams} teams).`
                    : `Per team, in US dollars. We’ll estimate your prize pool once you enter a number.${cost === 'unsure' ? ' Leave it blank if you don’t know yet.' : ''}`}
                </Hint>
              </div>
              <fieldset>
                <legend className="text-[14px] font-semibold">How Can People Pay You?</legend>
                <Hint>Choose all that apply. You’ll add your usernames once your league is set up.</Hint>
                <div className="mt-1.5 grid gap-x-6 min-[420px]:grid-cols-2">
                  {payChoices.map((p) => (
                    <Choose
                      key={p.value}
                      type="checkbox"
                      name="pay_by"
                      value={p.value}
                      checked={payBy.includes(p.value)}
                      onChange={(on) => setPayBy((all) => (on ? [...all, p.value] : all.filter((x) => x !== p.value)))}
                    >
                      {p.label}
                    </Choose>
                  ))}
                </div>
              </fieldset>
              {payBy.includes('other') && (
                <Field label="Other Way To Pay" name="pay_other" required maxLength={100} {...keep('pay')} />
              )}
            </>
          )}
          <fieldset>
            <legend className="text-[14px] font-semibold">Are You Playing Too?</legend>
            <div className="mt-1 flex gap-x-10">
              {(['yes', 'no'] as const).map((v) => (
                <Choose
                  key={v}
                  type="radio"
                  name="playing"
                  value={v}
                  required
                  disabled={v === 'yes' && !canPlay}
                  checked={playing === v}
                  onChange={() => setPlaying(v)}
                >
                  {v === 'yes' ? 'Yes' : 'No'}
                </Choose>
              ))}
            </div>
            {!canPlay && <Hint>{AT_JOIN_CAP} You can still run this one.</Hint>}
          </fieldset>
          {playing === 'yes' && (
            <Field
              label="Your Team Name"
              name="team"
              required
              maxLength={40}
              {...keep('team')}
              hint="You can change this later."
            />
          )}
        </Section>

        {/* People never see this. A script that fills in every box gives itself away. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
        <button className="btn mt-9 w-full !min-h-12 !text-[16px] sm:w-auto sm:!px-8" disabled={pending}>
          {approved ? (pending ? 'Creating…' : 'Create League') : 'Submit Request'}
        </button>
        {!approved && <AgreeLine button="Submit Request" />}
      </form>

      {!approved && (
        <dialog
          ref={dialog}
          aria-labelledby="check-title"
          className="m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-xl overflow-y-auto rounded-xl bg-surface p-5 text-text backdrop:bg-black/65 sm:p-8"
        >
          <h2
            id="check-title"
            ref={title}
            tabIndex={-1}
            className="display text-[34px] leading-[1.02] outline-none sm:text-[42px]"
          >
            Hold on! Let’s make sure everything looks right.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            If all of the details below are correct, click “Submit Request” to apply to become a League Manager. If you
            need to make a change, click “Edit Details,” make the fix, and re-submit.
          </p>
          {review && (
            <dl className="mt-5 divide-y divide-border border-y border-border text-[15px]">
              {summary(review, email, payChoices).map(([k, v]) => (
                <div key={k} className="grid gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[190px_1fr]">
                  <dt className="text-muted">{k}</dt>
                  <dd className="min-w-0 whitespace-pre-wrap font-medium [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => review && startTransition(() => run(review))}
            >
              {pending ? 'Submitting…' : 'Submit Request'}
            </button>
            <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => dialog.current?.close()}>
              Edit Details
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
/** Exactly what is about to be sent, in the order it was asked. */
function summary(f: FormData, email: string | null, payChoices: Choice[]): [string, string][] {
  const get = (k: string) => String(f.get(k) ?? '').trim(),
    cost = get('money'),
    cents = Math.round(Number(get('fee')) * 100),
    ways = f
      .getAll('pay_by')
      .map((v) => (v === 'other' ? get('pay_other') : payChoices.find((p) => p.value === v)?.label))
  return [
    ['Your Name', get('name')],
    ['Your Email Address', email ?? get('email')],
    ['Example Of Credibility', get('proof')],
    ['How You Heard About Us', get('heard') === 'other' ? get('heard_other') : get('heard')],
    ['League Name', get('league_name')],
    ['Number Of Teams', get('teams')],
    ['Free Or Paid', cost === 'free' ? 'Free' : cost === 'paid' ? 'Paid' : 'Unsure'],
    ...(cost === 'free'
      ? []
      : ([
          ['Expected Entry Fee', cents ? `${dollars(cents)} per team` : 'Not decided'],
          ...(cents ? [['Estimated Prize Pool', dollars(cents * Number(get('teams')))]] : []),
          ['How People Can Pay You', ways.join(', ') || 'Not decided'],
        ] as [string, string][])),
    ['Playing Too', get('playing') === 'yes' ? 'Yes' : 'No'],
    ...(get('playing') === 'yes' ? ([['Your Team Name', get('team')]] as [string, string][]) : []),
  ]
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 first-of-type:mt-0">
      <h2 className="display mb-5 border-b border-border pb-2 text-[28px]">{title}</h2>
      <div className="space-y-5">{children}</div>
    </section>
  )
}
function Hint({ id, live, children }: { id?: string; live?: boolean; children: React.ReactNode }) {
  return (
    <p id={id} aria-live={live ? 'polite' : undefined} className="mt-1 text-[13px] text-muted">
      {children}
    </p>
  )
}
function Select({
  label,
  name,
  value,
  onChange,
  hint,
  children,
}: {
  label: string
  name: string
  value: string
  onChange: (v: string) => void
  hint?: string
  children: React.ReactNode
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
      </label>
      <select
        id={id}
        name={name}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-h` : undefined}
        className="field mt-1.5"
      >
        <option value="" disabled>
          Choose one
        </option>
        {children}
      </select>
      {hint && <Hint id={`${id}-h`}>{hint}</Hint>}
    </div>
  )
}
function Choose({
  children,
  onChange,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] has-disabled:cursor-not-allowed has-disabled:text-muted">
      <input
        {...rest}
        onChange={(e) => onChange(e.target.checked)}
        className="size-[20px] shrink-0 accent-[var(--brand)]"
      />
      {children}
    </label>
  )
}
/** Type a number or step to it. */
function Teams({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const step = (by: number) =>
      onChange(String(Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, (Number(value) || MIN_TEAMS) + by)))),
    button = 'btn btn-quiet shrink-0 !px-0'
  return (
    <div>
      <label htmlFor="teams" className="text-[14px] font-semibold">
        Number Of Teams Playing
      </label>
      <div className="mt-1.5 flex max-w-[220px] gap-2">
        <button
          type="button"
          aria-label="One fewer team"
          className={button}
          disabled={Number(value) <= MIN_TEAMS}
          onClick={() => step(-1)}
        >
          <Minus size={18} aria-hidden />
        </button>
        <input
          id="teams"
          name="teams"
          type="number"
          inputMode="numeric"
          min={MIN_TEAMS}
          max={MAX_TEAMS}
          step={1}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby="teams-h"
          className="field no-spin text-center"
        />
        <button
          type="button"
          aria-label="One more team"
          className={button}
          disabled={Number(value) >= MAX_TEAMS}
          onClick={() => step(1)}
        >
          <Plus size={18} aria-hidden />
        </button>
      </div>
      <Hint id="teams-h">
        From {MIN_TEAMS} to {MAX_TEAMS}. Your league stops taking new teams at this number, and you can change it at any
        time before rosters lock.
      </Hint>
    </div>
  )
}
