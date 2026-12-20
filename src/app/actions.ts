'use server'
/** All writes. Each action works out who is asking and whether they may, before touching anything. */
import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getInvite, getLeague, getPool, getViewer, requireViewer } from '@/lib/data/access'
import { saveRecapEmails } from '@/lib/data/recap-emails'
import { CLOSED } from '@/lib/league-closed'
import { serviceClient, sessionClient } from '@/lib/supabase/server'
import { checkRoster, type PoolPlayer } from '@/lib/roster/validate'
import { SLOTS } from '@/lib/season/config'
import { safeNext } from '@/lib/safe-next'
import { fmtDateTime, fromEasternInput } from '@/lib/format'
import { parseMethods, RECORDED_AS } from '@/lib/payments/methods'
import { PRIZE_SPLITS } from '@/lib/scoring/standings'
import type { JsonValue } from '@/types/json'

export interface FormState {
  error?: string
  notice?: string
  email?: string
}
const first = (e: z.ZodError) => e.issues[0]?.message ?? 'Check the form and try again.'
const code = () => randomBytes(9).toString('base64url')

// ---- Sign in ----------------------------------------------------------------
export async function sendLink(_: FormState, form: FormData): Promise<FormState> {
  const email = z
    .email('Enter a valid email address.')
    .max(200)
    .safeParse(
      String(form.get('email') ?? '')
        .trim()
        .toLowerCase(),
    )
  if (!email.success) return { error: first(email.error) }
  const h = await headers(),
    host = h.get('x-forwarded-host') ?? h.get('host'),
    proto = h.get('x-forwarded-proto') ?? 'http'
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? `${proto}://${host}`
  const { error } = await (
    await sessionClient()
  ).auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(safeNext(form.get('next')))}` },
  })
  if (error) {
    console.error('sign-in email failed:', error.code ?? error.message)
    return {
      email: email.data,
      error:
        error.status === 429
          ? 'Too many sign-in emails just now. Wait a minute and try again.'
          : 'We could not send that email. Try again in a moment.',
    }
  }
  return { email: email.data, notice: 'sent' }
}
export async function verifyCode(_: FormState, form: FormData): Promise<FormState> {
  const p = z
    .object({ email: z.email(), token: z.string().regex(/^\d{6,10}$/, 'Enter the code from the email.') })
    .safeParse({ email: form.get('email'), token: String(form.get('token') ?? '').replace(/\s/g, '') })
  if (!p.success) return { error: first(p.error), email: String(form.get('email') ?? ''), notice: 'sent' }
  const { error } = await (await sessionClient()).auth.verifyOtp({ ...p.data, type: 'email' })
  if (error) return { error: 'That code is wrong or has expired.', email: p.data.email, notice: 'sent' }
  redirect(safeNext(form.get('next')))
}
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const auth = (await sessionClient()).auth
  const token = z.string().min(20).max(200).safeParse(form.get('token_hash'))
  if (token.success) {
    const { error } = await auth.verifyOtp({ token_hash: token.data, type: 'email' })
    if (error) return { error: 'This sign-in link has expired or was already used.' }
  } else {
    // Supabase's stock email sends a code that only the browser that asked for it can redeem.
    const code = z.string().min(8).max(200).safeParse(form.get('code'))
    if (!code.success) return { error: 'This sign-in link is not valid.' }
    const { error } = await auth.exchangeCodeForSession(code.data)
    if (error)
      return { error: 'This link has expired, or was opened in a different browser from the one you asked on.' }
  }
  redirect(safeNext(form.get('next')))
}
export async function signOut() {
  await (await sessionClient()).auth.signOut()
  redirect('/')
}

// ---- Leagues ----------------------------------------------------------------
const Name = z
  .string()
  .trim()
  .regex(/\S\s+\S/, 'Enter your first and last name.')
  .max(40, 'Keep names under 40 characters.')
const TeamName = z.string().trim().min(1, 'Give your team a name.').max(40, 'Keep team names under 40 characters.')

export async function createLeague(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer('/leagues/new')
  if (!viewer.canCreate) return { error: 'Your account cannot create leagues yet.' }
  const p = z
    .object({
      name: z.string().trim().min(3, 'Give the league a name of at least 3 characters.').max(60),
      fee: z.coerce.number().min(0).max(1000, 'Entry fees top out at $1,000.'),
      note: z.string().trim().max(300),
    })
    .safeParse({ name: form.get('name'), fee: form.get('fee') || 0, note: form.get('note') ?? '' })
  if (!p.success) return { error: first(p.error) }
  const db = serviceClient(),
    { data: season } = await db
      .from('seasons')
      .select('year')
      .eq('is_replay', false)
      .order('year', { ascending: false })
      .limit(1)
      .single()
  if (!season) return { error: 'No season is open right now.' }
  const base =
      p.data.name
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 45) || 'league',
    slug = `${base}-${randomBytes(3).toString('hex')}`
  const { error } = await db.from('leagues').insert({
    slug,
    name: p.data.name,
    year: season.year,
    commissioner_id: viewer.id,
    invite_code: code(),
    entry_fee_cents: Math.round(p.data.fee * 100),
    payment_note: p.data.note || null,
  })
  if (error) {
    console.error('create league:', error.message)
    return { error: 'The league could not be created. Try again.' }
  }
  redirect(`/l/${slug}/settings`)
}
export async function joinLeague(_: FormState, form: FormData): Promise<FormState> {
  const invite = String(form.get('code') ?? ''),
    viewer = await requireViewer(`/join/${encodeURIComponent(invite)}`),
    league = await getInvite(invite)
  if (!league) return { error: 'This invite link no longer works. Ask your League Manager for a new one.' }
  if (league.closed) return { error: CLOSED[league.closed] }
  const p = z.object({ name: Name, team: TeamName }).safeParse({ name: form.get('name'), team: form.get('team') })
  if (!p.success) return { error: first(p.error) }
  if (league.entry_fee_cents > 0 && form.get('agree') !== 'on')
    return { error: 'Confirm that you understand the payment deadline to join.' }
  const db = serviceClient(),
    { error } = await db
      .from('entries')
      .insert({ league_id: league.id, user_id: viewer.id, manager_name: p.data.name, team_name: p.data.team })
  if (error && !(error.code === '23505' && error.message.includes('user_id')))
    return {
      error: error.code === '23505' ? 'Another team already has that name.' : 'You could not be added. Try again.',
    }
  if (!viewer.name) await db.from('profiles').update({ display_name: p.data.name }).eq('id', viewer.id)
  redirect(`/l/${league.slug}/${league.entry_fee_cents > 0 ? 'pay' : 'roster'}`)
}

/** A player saying "I've paid". It points the League Manager at the money and changes nothing else. */
export async function claimPayment(_: FormState, form: FormData): Promise<FormState> {
  const slug = String(form.get('slug') ?? '')
  await requireViewer(`/l/${slug}/pay`)
  const v = await getLeague(slug),
    via = z.enum(RECORDED_AS).safeParse(form.get('via'))
  if (!v.mine || v.mine.paid || v.paymentsClosed) return { error: 'There is nothing to pay here.' }
  if (!via.success) return { error: 'Choose how you paid.' }
  const { error } = await serviceClient()
    .from('entries')
    .update({ claimed_at: new Date().toISOString(), claimed_via: via.data })
    .eq('id', v.mine.id)
  if (error) return { error: 'That was not saved. Try again.' }
  revalidatePath(`/l/${slug}`, 'layout')
  return {}
}

// ---- Recap emails -----------------------------------------------------------
/** Works from the link in an email, without signing in: the token is the proof. */
export async function setRecapEmails(_: FormState, form: FormData): Promise<FormState> {
  const token = z.uuid().safeParse(form.get('token')),
    on = form.get('on') === 'yes'
  if (!token.success || !(await saveRecapEmails(token.data, on)))
    return { error: 'That was not saved. Open the link in your email again.' }
  revalidatePath('/email/[token]', 'page')
  revalidatePath('/l/[slug]/recaps', 'page')
  return {}
}

// ---- Rosters ----------------------------------------------------------------
const Picks = z
  .array(z.object({ slot: z.enum(SLOTS as [string, ...string[]]), player_id: z.string().min(1).max(20) }))
  .max(16)
const SUBMIT_ERRORS: Record<string, string> = {
  LOCKED: 'Rosters are locked. Your last submitted roster is the one that counts.',
  LEAGUE_FINAL: 'This league is final.',
  NOT_OPEN: 'Rosters open once all 14 playoff teams are set.',
  NOT_ALLOWED: 'You cannot edit this roster.',
}

/** `entryId` is for the League Manager only. Everyone else always edits their own team. */
export async function saveRoster(
  slug: string,
  picks: unknown,
  submit: boolean,
  entryId?: string,
): Promise<{ ok: boolean; error?: string }> {
  const viewer = await getViewer()
  if (!viewer) return { ok: false, error: 'You have been signed out. Sign in again to save.' }
  const v = await getLeague(slug),
    parsed = Picks.safeParse(picks)
  if (!parsed.success) return { ok: false, error: 'That roster could not be read. Reload and try again.' }
  const override = Boolean(entryId && entryId !== v.mine?.id)
  if (override && !v.isCommissioner) return { ok: false, error: SUBMIT_ERRORS.NOT_ALLOWED }
  const target = override ? v.entries.find((e) => e.id === entryId)?.id : v.mine?.id
  if (!target) return { ok: false, error: SUBMIT_ERRORS.NOT_ALLOWED }
  // Before lock the League Manager cannot see rosters, so cannot overwrite them either.
  if (override && !v.locked) return { ok: false, error: 'You can correct a roster after rosters lock.' }
  if (!override && !v.open) return { ok: false, error: v.locked ? SUBMIT_ERRORS.LOCKED : SUBMIT_ERRORS.NOT_OPEN }
  const db = serviceClient()
  if (!submit) {
    if (override) return { ok: false, error: SUBMIT_ERRORS.NOT_ALLOWED }
    const { error } = await db
      .from('entries')
      .update({ draft: parsed.data as unknown as JsonValue })
      .eq('id', target)
    return error ? { ok: false, error: 'Your draft could not be saved.' } : { ok: true }
  }
  const pool = new Map((await getPool(v.league.year)).map((p) => [p.player_id, p as PoolPlayer])),
    check = checkRoster(parsed.data, pool, v.teams)
  if (!check.valid) return { ok: false, error: check.issues[0] }
  const { error } = await db.rpc('submit_roster', {
    p_entry: target,
    p_actor: viewer.id,
    p_slots: parsed.data as unknown as JsonValue,
    p_override: override,
  })
  if (error) {
    console.error('submit_roster:', error.message)
    return {
      ok: false,
      error: SUBMIT_ERRORS[error.message] ?? 'Your roster was not submitted. Check it and try again.',
    }
  }
  revalidatePath(`/l/${slug}`, 'layout')
  return { ok: true }
}

// ---- Commissioner -----------------------------------------------------------
async function commish(form: FormData) {
  const slug = String(form.get('slug') ?? ''),
    viewer = await requireViewer(`/l/${slug}/settings`),
    v = await getLeague(slug)
  if (!v.isCommissioner) throw new Error('Not allowed')
  const db = serviceClient()
  return {
    slug,
    v,
    db,
    viewer,
    log: (action: string, detail: JsonValue = {}) =>
      db.from('audit_log').insert({ league_id: v.league.id, actor_id: viewer.id, action, detail }),
    done: () => revalidatePath(`/l/${slug}`, 'layout'),
  }
}
const entryIn = (v: Awaited<ReturnType<typeof getLeague>>, form: FormData) =>
  v.entries.find((e) => e.id === form.get('entry'))

/**
 * Records money that arrived, however it came. After kickoff the same step puts
 * a team back in the standings, so it needs a second tap and a line in the log.
 */
export async function recordPayment(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    e = entryIn(c.v, form)
  if (!e || e.paid || c.v.league.finalized_at) return { error: 'Reload the page and try again.' }
  const p = z
    .object({
      via: z.enum(RECORDED_AS),
      note: z.string().trim().max(200, 'Keep the note under 200 characters.'),
    })
    .safeParse({ via: form.get('via'), note: form.get('note') ?? '' })
  if (!p.success) return { error: first(p.error) }
  if (c.v.paymentsClosed && form.get('late') !== 'on')
    return { error: 'Kickoff has passed. Confirm that this payment reached you in time.' }
  const { error } = await c.db
    .from('entries')
    .update({ paid: true, paid_at: new Date().toISOString(), paid_via: p.data.via, paid_note: p.data.note || null })
    .eq('id', e.id)
  if (error) return { error: 'The payment was not recorded.' }
  await c.log(c.v.paymentsClosed ? 'payment.late' : 'payment.marked', { entry: e.id, via: p.data.via })
  c.done()
  return {}
}
/** Closed after kickoff: nobody can be quietly dropped from a league that is under way. */
export async function undoPayment(form: FormData) {
  const c = await commish(form),
    e = entryIn(c.v, form)
  if (!e || !e.paid || c.v.paymentsClosed || form.get('confirm') !== 'yes') return
  await c.db.from('entries').update({ paid: false, paid_at: null, paid_via: null, paid_note: null }).eq('id', e.id)
  await c.log('payment.unmarked', { entry: e.id })
  c.done()
}
export async function removeEntry(form: FormData) {
  const c = await commish(form),
    e = entryIn(c.v, form)
  if (!e || c.v.locked || form.get('confirm') !== 'yes') return
  await c.db.from('entries').delete().eq('id', e.id)
  await c.log('team.removed', { team: e.team_name })
  c.done()
}
export async function resetInvite(form: FormData) {
  const c = await commish(form)
  await c.db.from('leagues').update({ invite_code: code() }).eq('id', c.v.league.id)
  await c.log('invite.reset')
  c.done()
}
export async function updateDetails(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  const p = z
    .object({
      name: z.string().trim().min(3, 'League names need at least 3 characters.').max(60),
      announcement: z.string().trim().max(500, 'Keep the announcement under 500 characters.'),
      lock: z.string(),
    })
    .safeParse({
      name: form.get('name'),
      announcement: form.get('announcement') ?? '',
      lock: form.get('lock') ?? '',
    })
  if (!p.success) return { error: first(p.error) }
  let lock = {}
  if (!c.v.locked && form.has('lock')) {
    const at = p.data.lock ? fromEasternInput(p.data.lock) : null
    if (p.data.lock && !at) return { error: 'Enter the deadline as a date and a time.' }
    if (at && at !== c.v.league.lock_at) {
      if (new Date(at).getTime() <= Date.now()) return { error: 'That deadline has already passed.' }
      if (c.v.latestLock && at > c.v.latestLock)
        return { error: `Rosters lock by ${fmtDateTime(c.v.latestLock)} at the latest. Choose an earlier time.` }
    }
    lock = { lock_at: at }
  }
  const { error } = await c.db
    .from('leagues')
    .update({ name: p.data.name, announcement: p.data.announcement || null, ...lock })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Those settings were not saved.' }
  await c.log('league.updated')
  c.done()
  return { notice: 'Settings saved.' }
}
/** The fee and payouts freeze with the rosters, so nobody's winnings change once the games start. */
export async function updateMoney(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  const p = z
    .object({
      fee: z.coerce.number().min(0).max(1000, 'Entry fees top out at $1,000.'),
      split: z.enum(PRIZE_SPLITS.map((x) => x.value)),
      note: z.string().trim().max(300, 'Keep the payment note under 300 characters.'),
    })
    .safeParse({ fee: form.get('fee') || 0, split: form.get('split') ?? '', note: form.get('note') ?? '' })
  if (!p.success) return { error: first(p.error) }
  const m = parseMethods((t) => form.get(t))
  if ('error' in m) return m
  const { error } = await c.db
    .from('leagues')
    .update({
      payment_note: p.data.note || null,
      payment_methods: m.methods,
      ...(c.v.locked
        ? {}
        : {
            entry_fee_cents: Math.round(p.data.fee * 100),
            prize_split: p.data.split ? p.data.split.split(',').map(Number) : null,
          }),
    })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Those settings were not saved.' }
  await c.log('league.money')
  c.done()
  return { notice: 'Entry fee and prizes saved.' }
}
export async function updateJoining(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    max = String(form.get('max') ?? '').trim()
  const p = z
    .number('Enter a number of teams, or leave it blank for no limit.')
    .int()
    .min(2, 'A league needs room for at least 2 teams.')
    .max(200, 'Leagues top out at 200 teams.')
    .nullable()
    .safeParse(max ? Number(max) : null)
  if (!p.success) return { error: first(p.error) }
  if (p.data !== null && p.data < c.v.entries.length)
    return { error: `You already have ${c.v.entries.length} teams. Set the limit at or above that.` }
  const { error } = await c.db
    .from('leagues')
    .update({ joining_open: form.get('open') === 'on', max_teams: p.data })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Those settings were not saved.' }
  await c.log('league.joining')
  c.done()
  return { notice: 'Saved.' }
}
/** Only before lock, and only after typing the name. Teams, drafts and the log go with it. */
export async function deleteLeague(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  if (c.v.locked) return { error: 'A league can’t be deleted after rosters lock.' }
  if (String(form.get('typed') ?? '').trim() !== c.v.league.name)
    return { error: 'Type the league name exactly to delete it.' }
  const { error } = await c.db.from('leagues').delete().eq('id', c.v.league.id)
  if (error) return { error: 'The league was not deleted. Try again.' }
  redirect('/')
}
export async function addAdjustment(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    e = entryIn(c.v, form)
  if (!e) return { error: 'Choose a team.' }
  const p = z
    .object({
      round: z.coerce.number().int().min(1).max(4),
      points: z.coerce
        .number()
        .min(-200)
        .max(200)
        .refine((n) => Math.round(n * 100) !== 0, 'Enter a number other than zero.'),
      reason: z.string().trim().min(3, 'Say why, so the league can see it.').max(200),
    })
    .safeParse({ round: form.get('round'), points: form.get('points'), reason: form.get('reason') })
  if (!p.success) return { error: first(p.error) }
  const { error } = await c.db.from('score_adjustments').insert({ entry_id: e.id, ...p.data, created_by: c.viewer.id })
  if (error) return { error: 'The adjustment was not saved.' }
  await c.log('score.adjusted', { entry: e.id, ...p.data })
  c.done()
  return { notice: 'Adjustment added.' }
}
export async function removeAdjustment(form: FormData) {
  const c = await commish(form),
    id = z.uuid().safeParse(form.get('id'))
  if (!id.success || !c.v.entries.length) return
  await c.db
    .from('score_adjustments')
    .delete()
    .eq('id', id.data)
    .in(
      'entry_id',
      c.v.entries.map((e) => e.id),
    )
  await c.log('score.adjustment.removed', { id: id.data })
  c.done()
}
export async function saveNote(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    p = z
      .object({
        round: z.coerce.number().int().min(1).max(4),
        note: z.string().trim().max(5000, 'Keep it under 5,000 characters.'),
      })
      .safeParse({ round: form.get('round'), note: form.get('note') ?? '' })
  if (!p.success) return { error: first(p.error) }
  const { error } = await c.db
    .from('recaps')
    .update({ commissioner_note: p.data.note || null })
    .eq('league_id', c.v.league.id)
    .eq('round', p.data.round)
  if (error) return { error: 'Your note was not saved.' }
  await c.log('recap.note', { round: p.data.round })
  c.done()
  return { notice: 'Note saved.' }
}
export async function finalizeLeague(form: FormData) {
  const c = await commish(form)
  if (!c.v.over || form.get('confirm') !== 'yes') return
  await c.db
    .from('leagues')
    .update({ finalized_at: c.v.league.finalized_at ? null : new Date().toISOString() })
    .eq('id', c.v.league.id)
  await c.log(c.v.league.finalized_at ? 'league.reopened' : 'league.finalized')
  c.done()
}
