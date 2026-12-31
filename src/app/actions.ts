'use server'
/** All writes. Each action works out who is asking and whether they may, before touching anything. */
import { randomBytes, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { z } from 'zod'
import {
  getInvite,
  getLeague,
  getMyLeagues,
  getOpenSeason,
  getPool,
  getViewer,
  mayCreate,
  requireViewer,
} from '@/lib/data/access'
import { HEARD, PAY_BY, payLabels } from '@/lib/league-request'
import { requireSuperAdmin } from '@/lib/data/admin'
import { TEAM_EMAIL } from '@/content/contact'
import {
  approvedEmail,
  deniedEmail,
  feedbackEmail,
  inviteEmail,
  receivedEmail,
  requestEmail,
  type Request,
} from '@/lib/email/note-email'
import { sendEmail } from '@/lib/email/resend'
import { claimUpdateEmails, sendUpdateEmails } from '@/lib/email/send-updates'
import {
  AT_JOIN_CAP,
  AT_RUN_CAP,
  INVITES_PER_ADDRESS,
  INVITES_PER_PERSON,
  INVITES_PER_SITE,
  MAX_JOINED,
  MAX_RUN,
  MAX_TEAMS,
  MIN_TEAMS,
  MESSAGES_PER_LEAGUE,
  MESSAGES_PER_PERSON,
  TEAM_LIMITS,
} from '@/lib/limits'
import { saveRecapEmails } from '@/lib/data/recap-emails'
import { countAsked } from '@/lib/data/visits'
import { cleanLine, readable } from '@/lib/clean-text'
import { CLOSED, STARTED } from '@/lib/league-closed'
import { tooMany } from '@/lib/rate-limit'
import { serviceClient, sessionClient } from '@/lib/supabase/server'
import { checkRoster, type PoolPlayer } from '@/lib/roster/validate'
import { SLOTS } from '@/lib/season/config'
import { safeNext } from '@/lib/safe-next'
import { justEmailed, OLD_LINK, SIGN_IN_COOKIE, SIGN_IN_COOKIE_AGE } from '@/lib/sign-in'
import { fmtDateTime, fromEasternInput, readDollars } from '@/lib/format'
import { parseMethods, RECORDED_AS } from '@/lib/payments/methods'
import { PRIZE_SPLITS, prizeSplit, readSplit } from '@/lib/scoring/standings'
import type { JsonValue } from '@/types/json'

export interface FormState {
  error?: string
  notice?: string
  email?: string
}
const first = (e: z.ZodError) => e.issues[0]?.message ?? 'Check the form and try again.'
const code = () => randomBytes(9).toString('base64url')
const HOUR = 3600,
  DAY = 86_400,
  SLOW_DOWN = 'That’s a lot of tries. Wait a while, then try again.'
const Email = z.email('Enter a valid email address.').max(200)
const readEmail = (form: FormData) =>
  Email.safeParse(
    String(form.get('email') ?? '')
      .trim()
      .toLowerCase(),
  )

// ---- Asking to start a league -----------------------------------------------
const Name = z
  .string()
  .regex(/\S\s+\S/, 'Enter your first and last name.')
  .max(40, 'Keep names under 40 characters.')
  .refine(readable, 'Enter your first and last name.')
const TeamName = z
  .string()
  .min(1, 'Give your team a name.')
  .max(40, 'Keep team names under 40 characters.')
  .refine(readable, 'Give your team a name people can read.')
const LeagueName = z
  .string()
  .min(3, 'League names need at least 3 characters.')
  .max(60, 'Keep league names under 60 characters.')
  .refine(readable, 'Give the league a name people can read.')
const typedOther = (form: FormData, name: string) => cleanLine(form.get(name))
/** The League Details half of the form, the same for a request and for someone already approved. */
function readDetails(form: FormData) {
  const money = z.enum(['free', 'paid', 'unsure'], 'Choose free, paid or unsure.').safeParse(form.get('money')),
    free = money.data === 'free',
    payBy = free ? [] : PAY_BY.map((p) => p.value).filter((v) => form.getAll('pay_by').includes(v)),
    playing = form.get('playing')
  return z
    .object({
      league_name: LeagueName,
      teams: z
        .number('Enter how many teams are playing.')
        .int('Enter a whole number of teams.')
        .min(MIN_TEAMS, `A league needs at least ${MIN_TEAMS} teams.`)
        .max(MAX_TEAMS, `Leagues top out at ${MAX_TEAMS} teams.`),
      money: z.enum(['free', 'paid', 'unsure'], 'Choose free, paid or unsure.'),
      fee_cents: z
        .number('Enter the entry fee in dollars.')
        .min(money.data === 'paid' ? 100 : 0, 'Enter an entry fee of at least $1, or choose Free or Unsure.')
        .max(100_000, 'Entry fees top out at $1,000.'),
      pay_by: z.array(z.string()).min(money.data === 'paid' ? 1 : 0, 'Choose at least one way people can pay you.'),
      pay_other: z
        .string()
        .min(1, 'Tell us the other way people can pay you.')
        .max(100, 'Keep the other way to pay under 100 characters.')
        .nullable(),
      playing: z.enum(['yes', 'no'], 'Tell us whether you’re playing too.'),
      team_name: TeamName.nullable(),
    })
    .transform(({ playing, ...d }) => ({ ...d, team_name: playing === 'yes' ? d.team_name : null }))
    .safeParse({
      league_name: cleanLine(form.get('league_name')),
      teams: Number(form.get('teams') || NaN),
      money: form.get('money'),
      fee_cents: free ? 0 : Math.round(Number(form.get('fee') || (money.data === 'unsure' ? 0 : NaN)) * 100),
      pay_by: payBy,
      pay_other: payBy.includes('other') ? typedOther(form, 'pay_other') : null,
      playing,
      team_name: playing === 'yes' ? cleanLine(form.get('team')) : null,
    })
}
type Details = NonNullable<ReturnType<typeof readDetails>['data']>
/** Anyone can ask. Nothing happens until the Super Admin says yes, and the answer goes to the address given here. */
export async function requestLeague(_: FormState, form: FormData): Promise<FormState> {
  if (form.get('website')) return { notice: 'saved' }
  const viewer = await getViewer(),
    heard = String(form.get('heard') ?? ''),
    email = viewer?.email ? { success: true as const, data: viewer.email.toLowerCase() } : readEmail(form),
    p = z
      .object({
        name: Name,
        proof: z
          .string()
          .trim()
          .min(1, 'Add something that shows you’re a real person.')
          .max(500, 'Keep your example of credibility under 500 characters.'),
        heard: z
          .string()
          .min(1, 'Tell us how you heard about us.')
          .max(120, 'Keep how you heard about us under 120 characters.'),
      })
      .safeParse({
        name: cleanLine(form.get('name')),
        // Browsers count a line break as one character and send it as two.
        proof: String(form.get('proof') ?? '').replace(/\r\n/g, '\n'),
        heard: heard === 'other' ? typedOther(form, 'heard_other') : HEARD.includes(heard) ? heard : '',
      }),
    d = readDetails(form)
  if (!p.success && p.error.issues[0].path[0] === 'name') return { error: first(p.error) }
  if (!email.success) return { error: first(email.error) }
  if (!p.success) return { error: first(p.error) }
  if (!d.success) return { error: first(d.error) }
  if (await tooMany('request', 6, DAY)) return { error: SLOW_DOWN }
  const db = serviceClient(),
    row = {
      email: email.data,
      ...p.data,
      ...d.data,
      signed_in: !!viewer?.email,
    },
    failed = { error: 'That didn’t go through. Try again in a moment.' }
  // Someone turned down may ask again. Only the address's proven owner can change a request
  // that is waiting, since a stranger may have sent it. An approved one stays as it is.
  const again = await db
      .from('league_requests')
      .update({
        ...row,
        status: 'pending',
        created_at: new Date().toISOString(),
        decided_at: null,
        decided_by: null,
        email_failed: false,
        set_up_at: null,
        // Links in an earlier email described something else, so they stop working.
        review_token: randomUUID(),
      })
      .eq('email', row.email)
      .in('status', viewer?.email ? ['declined', 'pending'] : ['declined'])
      .select('review_token'),
    added = again.data?.length
      ? again
      : await db
          .from('league_requests')
          .upsert(row, { onConflict: 'email', ignoreDuplicates: true })
          .select('review_token')
  if (again.error || added.error) {
    console.error('league request:', (again.error ?? added.error)?.message)
    return failed
  }
  const token = added.data?.[0]?.review_token
  if (token)
    after(async () => {
      await tellSuperAdmin(row, token)
      await sendReceipt(row)
    })
  // Signed-in people aren’t counted, as the privacy policy says.
  if (token && !viewer) await countAsked((await headers()).get('host') ?? '')
  revalidatePath('/admin')
  return { notice: 'saved' }
}
/** The whole request, with links to answer it. At most ten a day, so a flood of requests can't use up the sign-in emails. */
async function tellSuperAdmin(r: Request, token: string) {
  const site = process.env.NEXT_PUBLIC_APP_URL
  if (!process.env.RESEND_API_KEY || !site || (await tooMany('request-note', 10, DAY, 'site'))) return
  const { data } = await serviceClient().rpc('super_admin_emails')
  for (const to of (data ?? []) as string[]) {
    const sent = await sendEmail(to, requestEmail(site, r, token), `request/${randomBytes(9).toString('hex')}`)
    if (!sent.ok) console.error('request email:', sent.error)
  }
}

/**
 * A copy of their answers, to the address on the form. Anyone can type any address, so it goes
 * out only for a request that was new or changed, and at most twenty times a day.
 */
async function sendReceipt(r: Request) {
  const site = process.env.NEXT_PUBLIC_APP_URL
  if (!process.env.RESEND_API_KEY || !site || (await tooMany('request-copy', 20, DAY, 'site'))) return
  const sent = await sendEmail(r.email, receivedEmail(site, r), `receipt/${randomBytes(9).toString('hex')}`)
  if (!sent.ok) console.error('request receipt:', sent.error)
}

// ---- Super Admin ------------------------------------------------------------
export async function decideRequest(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireSuperAdmin(),
    email = readEmail(form),
    to = z.enum(['approved', 'declined', 'removed']).safeParse(form.get('status'))
  if (!email.success || !to.success) return { error: 'Reload the page and try again.' }
  const db = serviceClient(),
    // Taking an approval back is quiet. Only someone waiting for an answer is emailed one.
    from = { approved: ['pending', 'declined'], declined: ['pending'], removed: ['approved'] }[to.data],
    { data, error } = await db
      .from('league_requests')
      .update({ ...decided(to.data === 'approved'), decided_by: viewer.id })
      .eq('email', email.data)
      .in('status', from)
      .select(ANSWERED)
  if (error) return { error: 'That was not saved. Try again.' }
  if (data.length && to.data !== 'removed') await answer(data[0], to.data === 'approved')
  revalidatePath('/admin')
  return {}
}
/**
 * The same decision from the links in the Super Admin's email, with no sign-in: the token is
 * the proof. It works only while that exact request is waiting, so it can't undo anything.
 */
export async function reviewRequest(_: FormState, form: FormData): Promise<FormState> {
  const token = z.uuid().safeParse(form.get('token')),
    to = z.enum(['approved', 'declined']).safeParse(form.get('status'))
  if (!token.success || !to.success) return { error: 'Open the link in your email again.' }
  const { data, error } = await serviceClient()
    .from('league_requests')
    .update({ ...decided(to.data === 'approved'), decided_by: null })
    .eq('review_token', token.data)
    .eq('status', 'pending')
    .select(ANSWERED)
  if (error) return { error: 'That was not saved. Try again.' }
  if (data.length) await answer(data[0], to.data === 'approved')
  revalidatePath('/request/[token]', 'page')
  revalidatePath('/admin')
  return {}
}
const ANSWERED = 'name, email'
const decided = (yes: boolean) => ({
  status: yes ? 'approved' : 'declined',
  decided_at: new Date().toISOString(),
  email_failed: false,
})
/** Sets the league up if they have an account, then tells the person. The pages show anyone the email didn't reach. */
async function answer(r: Parameters<typeof approvedEmail>[1], yes: boolean) {
  if (yes) {
    const { data: id } = await serviceClient().rpc('user_for_email', { p_email: r.email })
    if (id) await setUpLeague(r.email, id)
  }
  const site = process.env.NEXT_PUBLIC_APP_URL,
    sent =
      process.env.RESEND_API_KEY && site
        ? await sendEmail(
            r.email,
            (yes ? approvedEmail : deniedEmail)(site, r),
            `answer/${randomBytes(9).toString('hex')}`,
          )
        : { ok: false as const, error: 'email is off' }
  if (sent.ok) return
  console.error('request answer:', sent.error)
  await serviceClient().from('league_requests').update({ email_failed: true }).eq('email', r.email)
}
/**
 * Turns an approved request into its league, once. Runs on approval for someone who has an
 * account, and at sign-in for someone who doesn't yet, so only the address's owner gets it.
 * If it can't be made, the request stays open and /start offers the same details again.
 */
async function setUpLeague(email: string, userId: string) {
  const db = serviceClient(),
    season = await getOpenSeason()
  if (!season) return
  const mark = (set_up_at: string | null) => db.from('league_requests').update({ set_up_at }).eq('email', email),
    { data, error } = await mark(new Date().toISOString())
      .eq('status', 'approved')
      .is('set_up_at', null)
      .select('name, league_name, teams, money, fee_cents, pay_by, pay_other, team_name')
  if (error) console.error('set up league:', error.message)
  const r = data?.[0]
  if (!r) return
  // An account that has never opened a page has no profile yet.
  await db.from('profiles').upsert({ id: userId }, { onConflict: 'id', ignoreDuplicates: true })
  const { data: profile } = await db.from('profiles').select('display_name').eq('id', userId).maybeSingle(),
    made = await openLeague({ id: userId, name: profile?.display_name ?? null }, r.name, r as Details, season.year)
  if ('error' in made) await mark(null)
}
/** Never stands between someone and signing in. */
async function setUpAfterSignIn() {
  try {
    const viewer = await getViewer()
    if (viewer?.email) await setUpLeague(viewer.email.toLowerCase(), viewer.id)
  } catch (e) {
    console.error('set up after sign-in:', e instanceof Error ? e.message : e)
  }
}
/** Which leagues get recaps written by Claude. Their team names are read by it, so only leagues the owner trusts. */
export async function setHandRecaps(form: FormData) {
  await requireSuperAdmin()
  const id = z.uuid().safeParse(form.get('league'))
  if (!id.success) return
  await serviceClient()
    .from('leagues')
    .update({ hand_recaps: form.get('on') === 'yes' })
    .eq('id', id.data)
  revalidatePath('/admin')
}

// ---- Feedback ---------------------------------------------------------------
/** Anyone can write in, signed in or not. It's emailed to us and kept nowhere else, so a failure has to say so. */
export async function sendFeedback(_: FormState, form: FormData): Promise<FormState> {
  const p = z
    .object({
      name: z
        .string()
        .min(1, 'Enter your name.')
        .max(40, 'Keep names under 40 characters.')
        .refine(readable, 'Enter your name.'),
      email: Email,
      body: z
        .string()
        .trim()
        .min(1, 'Write your feedback first.')
        .max(5000, 'Keep it under 5,000 characters.')
        .refine(readable, 'Write your feedback first.'),
    })
    .safeParse({
      name: cleanLine(form.get('name')),
      email: String(form.get('email') ?? '')
        .trim()
        .toLowerCase(),
      body: String(form.get('body') ?? '').replace(/\r\n/g, '\n'),
    })
  if (!p.success) return { error: first(p.error) }
  const instead = `Email it to ${TEAM_EMAIL} instead.`
  // It shares the daily allowance with sign-in emails, so the whole site gets twenty.
  if ((await tooMany('feedback', 5, HOUR)) || (await tooMany('feedback-day', 20, DAY, 'site')))
    return { error: `We can’t take more feedback here right now. ${instead}` }
  const viewer = await getViewer(),
    sent = process.env.RESEND_API_KEY
      ? await sendEmail(
          TEAM_EMAIL,
          feedbackEmail({ ...p.data, signed_in: viewer?.email.toLowerCase() === p.data.email }),
          `feedback/${randomUUID()}`,
        )
      : { ok: false as const, error: 'email is off' }
  if (!sent.ok) {
    console.error('feedback:', sent.error)
    return { error: `Your feedback didn’t send. ${instead}` }
  }
  return { notice: 'sent' }
}

// ---- Sign in ----------------------------------------------------------------
export async function sendLink(_: FormState, form: FormData): Promise<FormState> {
  const email = readEmail(form)
  if (!email.success) return { error: first(email.error) }
  // Every sign-in email comes out of one daily allowance, so nobody gets to spend it all.
  if (
    (await tooMany('link', 12, HOUR)) ||
    (await tooMany('link-day', 20, DAY)) ||
    (await tooMany('link-to', 6, HOUR, email.data))
  )
    return { email: email.data, error: 'Too many sign-in emails just now. Try again in an hour.' }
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
  if (error && !justEmailed(error)) {
    console.error('sign-in email failed:', error.code ?? error.message)
    return {
      email: email.data,
      error:
        error.status === 429
          ? 'Too many sign-in emails just now. Wait a minute and try again.'
          : 'We could not send that email. Try again in a moment.',
    }
  }
  const store = await cookies()
  store.set(SIGN_IN_COOKIE, email.data, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.VERCEL === '1',
    path: '/',
    maxAge: SIGN_IN_COOKIE_AGE,
  })
  return error
    ? {
        email: email.data,
        notice: 'sent',
        error: 'We emailed you less than a minute ago, and that email still works. Wait a minute to get another.',
      }
    : { email: email.data, notice: 'sent' }
}
/** Goes back to asking for an email address. */
export async function restartSignIn(): Promise<FormState> {
  ;(await cookies()).delete(SIGN_IN_COOKIE)
  return {}
}
/** Supabase gives one answer for a link or code that is old, used or wrong. Anything else is our trouble, not theirs. */
const refused = (kind: string, e: { code?: string; message: string }, old: string) => {
  console.error(`sign-in ${kind} refused:`, e.code ?? e.message)
  return e.code === 'otp_expired' ? old : 'Something went wrong on our end. Wait a moment and try again.'
}
async function signedIn(form: FormData): Promise<never> {
  await setUpAfterSignIn()
  ;(await cookies()).delete(SIGN_IN_COOKIE)
  redirect(safeNext(form.get('next')))
}
export async function verifyCode(_: FormState, form: FormData): Promise<FormState> {
  const p = z
    .object({
      email: z.email('Enter the email address we sent the code to.'),
      token: z.string().regex(/^\d{6,10}$/, 'Enter the code from the email.'),
    })
    .safeParse({
      email: String(form.get('email') ?? '')
        .trim()
        .toLowerCase(),
      token: String(form.get('token') ?? '').replace(/\s/g, ''),
    })
  if (!p.success) return { error: first(p.error), email: String(form.get('email') ?? ''), notice: 'sent' }
  // Six digits can be guessed, given enough tries. The link in the email still works.
  if ((await tooMany('code', 40, HOUR)) || (await tooMany('code-for', 10, HOUR, p.data.email)))
    return { error: 'Too many tries. Use the button in the email instead.', email: p.data.email, notice: 'sent' }
  const { error } = await (await sessionClient()).auth.verifyOtp({ ...p.data, type: 'email' })
  if (error)
    return {
      error: refused(
        'code',
        error,
        'That code didn’t work. Only the code in the newest email from us does, for one hour.',
      ),
      email: p.data.email,
      notice: 'sent',
    }
  return signedIn(form)
}
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const auth = (await sessionClient()).auth
  const token = z.string().min(20).max(200).safeParse(form.get('token_hash'))
  let error: string | null = null
  if (token.success) {
    const r = await auth.verifyOtp({ token_hash: token.data, type: 'email' })
    if (r.error) error = refused('link', r.error, OLD_LINK)
  } else {
    // Supabase's stock email sends a code that only the browser that asked for it can redeem.
    const code = z.string().min(8).max(200).safeParse(form.get('code'))
    if (!code.success) return { error: 'This sign-in link is not valid.' }
    if ((await auth.exchangeCodeForSession(code.data)).error)
      error = 'This link has expired, or was opened in a different browser from the one you asked on.'
  }
  // A second tap finds the link used by the first one, and that person is already in.
  if (error && !(await getViewer())) return { error }
  return signedIn(form)
}
export async function signOut() {
  await (await sessionClient()).auth.signOut()
  redirect('/')
}

// ---- Leagues ----------------------------------------------------------------
const JOIN_ERRORS: Record<string, string> = {
  NO_INVITE: 'This invite link no longer works. Ask your League Manager for a new one.',
  REMOVED: 'You were removed from this league. Ask your League Manager for a new link if that was a mistake.',
  LOCKED: CLOSED.locked,
  PAUSED: CLOSED.paused,
  FULL: CLOSED.full,
  TOO_MANY_JOINED: AT_JOIN_CAP,
  NO_EMAIL: 'Your account has no email address. Sign out, then sign in with your email.',
}
/** The database decides whether there is room, whether it is too late, and whether this person may come in. */
async function addTeam(viewer: { id: string; name: string | null }, invite: string, name: string, team: string) {
  const db = serviceClient(),
    { error } = await db.rpc('join_league', { p_code: invite, p_user: viewer.id, p_manager: name, p_team: team })
  if (!error) {
    if (!viewer.name) await db.from('profiles').update({ display_name: name }).eq('id', viewer.id)
    return null
  }
  if (error.code === '23505') return 'Another team already has that name.'
  if (!JOIN_ERRORS[error.message]) console.error('join league:', error.message)
  return JOIN_ERRORS[error.message] ?? 'You could not be added. Try again.'
}

/** Another league for someone already approved. Their first one comes from their request. */
export async function createLeague(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer('/start')
  if (!(await mayCreate(viewer))) return { error: 'Your request to start a league hasn’t been approved yet.' }
  const name = Name.safeParse(cleanLine(form.get('name'))),
    d = readDetails(form)
  if (!name.success) return { error: first(name.error) }
  if (!d.success) return { error: first(d.error) }
  const season = await getOpenSeason()
  if (!season) return { error: 'The playoffs have started, so new leagues are closed until next season.' }
  const mine = (await getMyLeagues(viewer)).filter((l) => l.year === season.year)
  if (mine.filter((l) => l.runs).length >= MAX_RUN) return { error: AT_RUN_CAP }
  if (d.data.team_name && mine.filter((l) => l.team).length >= MAX_JOINED)
    return { error: `${AT_JOIN_CAP} You can still run this one: choose “No” for “Are You Playing Too?”` }
  if (await tooMany('create', 20, DAY, viewer.id)) return { error: SLOW_DOWN }
  // If their request never became a league, this one takes its place.
  if (viewer.email)
    await serviceClient()
      .from('league_requests')
      .update({ set_up_at: new Date().toISOString() })
      .eq('email', viewer.email.toLowerCase())
      .is('set_up_at', null)
  const made = await openLeague(viewer, name.data, d.data, season.year, viewer.isSuperAdmin)
  if ('error' in made) return made
  redirect(`/l/${made.slug}/settings`)
}
async function openLeague(
  owner: { id: string; name: string | null },
  manager: string,
  d: Details,
  year: number,
  handRecaps = false,
): Promise<{ slug: string } | { error: string }> {
  const base =
      d.league_name
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 45) || 'league',
    slug = `${base}-${randomBytes(3).toString('hex')}`,
    invite = code()
  const { error } = await serviceClient()
    .from('leagues')
    .insert({
      slug,
      name: d.league_name,
      year,
      commissioner_id: owner.id,
      invite_code: invite,
      max_teams: d.teams,
      entry_fee_cents: d.fee_cents,
      prize_split: prizeSplit(d.fee_cents * d.teams),
      // Players see how they can pay before the League Manager has added a single username.
      payment_note: d.pay_by.length ? `Ways to pay: ${payLabels(d.pay_by, d.pay_other)}.` : null,
      hand_recaps: handRecaps,
    })
  if (error?.message === 'TOO_MANY_RUN') return { error: AT_RUN_CAP }
  if (error) {
    console.error('create league:', error.message)
    return { error: 'The league could not be created. Try again.' }
  }
  // The league exists either way. If this fails, its page still offers "Join as a player".
  if (d.team_name) await addTeam(owner, invite, manager, d.team_name)
  return { slug }
}
export async function joinLeague(_: FormState, form: FormData): Promise<FormState> {
  const invite = String(form.get('code') ?? ''),
    viewer = await requireViewer(`/join/${encodeURIComponent(invite)}`),
    league = await getInvite(invite)
  if (!league) return { error: JOIN_ERRORS.NO_INVITE }
  if (league.closed) return { error: CLOSED[league.closed] }
  const p = z
    .object({ name: Name, team: TeamName })
    .safeParse({ name: cleanLine(form.get('name')), team: cleanLine(form.get('team')) })
  if (!p.success) return { error: first(p.error) }
  if (league.entry_fee_cents > 0 && form.get('agree') !== 'on')
    return { error: 'Confirm that you understand the payment deadline to join.' }
  const error = await addTeam(viewer, invite, p.data.name, p.data.team)
  if (error) return { error }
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

// ---- League emails -----------------------------------------------------------
/**
 * The link in an email is enough to stop, without signing in. Starting again takes the
 * signed-in owner, because a reply to a league message quotes that link to whoever sent it.
 */
export async function setRecapEmails(_: FormState, form: FormData): Promise<FormState> {
  const token = z.uuid().safeParse(form.get('token')),
    on = form.get('on') === 'yes'
  const viewer = on ? await getViewer() : null
  if (on && !viewer) return { error: 'Sign in first, then turn league emails back on.' }
  if (!token.success || !(await saveRecapEmails(token.data, on, viewer?.id)))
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

/** People edit their own team and nobody else's, and only until rosters lock. No exceptions, League Managers included. */
export async function saveRoster(
  slug: string,
  picks: unknown,
  submit: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const viewer = await getViewer()
  if (!viewer) return { ok: false, error: 'You have been signed out. Sign in again to save.' }
  const v = await getLeague(String(slug)),
    parsed = Picks.safeParse(picks)
  if (!parsed.success) return { ok: false, error: 'That roster could not be read. Reload and try again.' }
  if (!v.mine) return { ok: false, error: SUBMIT_ERRORS.NOT_ALLOWED }
  if (!v.open) return { ok: false, error: v.locked ? SUBMIT_ERRORS.LOCKED : SUBMIT_ERRORS.NOT_OPEN }
  const db = serviceClient()
  if (!submit) {
    const { error } = await db
      .from('entries')
      .update({ draft: parsed.data as unknown as JsonValue })
      .eq('id', v.mine.id)
    return error ? { ok: false, error: 'Your draft could not be saved.' } : { ok: true }
  }
  if (await tooMany('roster', 60, HOUR, viewer.id)) return { ok: false, error: SLOW_DOWN }
  const pool = new Map((await getPool(v.league.year)).map((p) => [p.player_id, p as PoolPlayer])),
    check = checkRoster(parsed.data, pool, v.teams)
  if (!check.valid) return { ok: false, error: check.issues[0] }
  const { error } = await db.rpc('submit_roster', {
    p_entry: v.mine.id,
    p_actor: viewer.id,
    p_slots: parsed.data as unknown as JsonValue,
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
/** Closed at lock: rosters are public from then on, and nobody may drop a rival after seeing one. */
export async function undoPayment(form: FormData) {
  const c = await commish(form),
    e = entryIn(c.v, form)
  if (!e || !e.paid || c.v.locked || form.get('confirm') !== 'yes') return
  await c.db.from('entries').update({ paid: false, paid_at: null, paid_via: null, paid_note: null }).eq('id', e.id)
  await c.log('payment.unmarked', { entry: e.id })
  c.done()
}
export async function removeEntry(form: FormData) {
  const c = await commish(form),
    e = entryIn(c.v, form)
  if (!e || c.v.locked || form.get('confirm') !== 'yes') return
  const { data } = await c.db.from('entries').select('user_id').eq('id', e.id).maybeSingle()
  // First, or the same invite link could let them back in between the two steps.
  if (data?.user_id && data.user_id !== c.v.league.commissioner_id) {
    const blocked = await c.db.from('removed_members').upsert({ league_id: c.v.league.id, user_id: data.user_id })
    if (blocked.error) return
  }
  const { error } = await c.db.from('entries').delete().eq('id', e.id)
  if (error) return
  await c.log('team.removed', { team: e.team_name })
  c.done()
}
export async function resetInvite(form: FormData) {
  const c = await commish(form)
  if (c.v.locked || form.get('confirm') !== 'yes') return
  await c.db.from('leagues').update({ invite_code: code() }).eq('id', c.v.league.id)
  await c.db.from('removed_members').delete().eq('league_id', c.v.league.id)
  await c.log('invite.reset')
  c.done()
}
/** Every setting freezes when rosters lock. The database refuses a late change too (`guard_started`). */
export async function updateDetails(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  if (c.v.locked) return { error: STARTED }
  const p = z
    .object({ name: LeagueName, lock: z.string() })
    .safeParse({ name: cleanLine(form.get('name')), lock: form.get('lock') ?? '' })
  if (!p.success) return { error: first(p.error) }
  let lock = {}
  if (form.has('lock')) {
    const at = p.data.lock ? fromEasternInput(p.data.lock) : null
    if (p.data.lock && !at) return { error: 'Enter the deadline as a date and a time.' }
    if (at && at !== c.v.league.lock_at) {
      // A deadline that passes before the field is set would shut everyone out before they could build a roster.
      if (!c.v.open || !c.v.latestLock)
        return { error: 'You can set an earlier deadline once the NFL sets all 14 playoff teams.' }
      if (new Date(at).getTime() <= Date.now()) return { error: 'That deadline has already passed.' }
      if (new Date(at).getTime() < Date.now() + HOUR * 1000)
        return { error: 'Give people at least an hour. A deadline can’t be undone once it passes.' }
      if (new Date(at) > new Date(c.v.latestLock))
        return { error: `Rosters lock by ${fmtDateTime(c.v.latestLock)} at the latest. Choose an earlier time.` }
    }
    lock = { lock_at: at }
  }
  const { error } = await c.db
    .from('leagues')
    .update({ name: p.data.name, ...lock })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Those settings were not saved.' }
  await c.log('league.updated')
  c.done()
  return { notice: 'Settings saved.' }
}
/** What the league hears from the site, not how it is scored, so this can change at any time. */
export async function saveUpdates(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    mode = z.enum(['auto', 'manual', 'both']).safeParse(form.get('updates'))
  if (!mode.success) return { error: 'Choose one of the three.' }
  const { error } = await c.db.from('leagues').update({ updates: mode.data }).eq('id', c.v.league.id)
  if (error) return { error: 'That was not saved.' }
  await c.log('league.updates')
  c.done()
  return { notice: 'Saved.' }
}
/** Posts a message on the league's updates page and emails it to everyone with a team. */
export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  if (!(await mayCreate(c.viewer))) return { error: 'Messages are turned off for your account.' }
  if (c.v.updates === 'auto')
    return { error: 'This league only gets automatic updates. Change that setting first, then send your message.' }
  const p = z
    .object({
      subject: z
        .string()
        .min(1, 'Give your message a subject.')
        .max(100, 'Keep the subject under 100 characters.')
        .refine(readable, 'Give your message a subject.'),
      body: z
        .string()
        .trim()
        .min(1, 'Write a message first.')
        .max(5000, 'Keep it under 5,000 characters.')
        .refine(readable, 'Write a message first.'),
    })
    .safeParse({
      subject: cleanLine(form.get('subject')),
      // Browsers count a line break as one character and send it as two.
      body: String(form.get('body') ?? '').replace(/\r\n/g, '\n'),
    })
  if (!p.success) return { error: first(p.error) }
  if (await tooMany('message-by', MESSAGES_PER_PERSON, DAY, c.viewer.id))
    return { error: `You can send ${MESSAGES_PER_PERSON} messages a day across your leagues. Try again tomorrow.` }
  if (await tooMany('message', MESSAGES_PER_LEAGUE, DAY, c.v.league.id))
    return { error: `Leagues can send ${MESSAGES_PER_LEAGUE} messages a day. Try again tomorrow.` }
  const { data, error } = await c.db
    .from('league_updates')
    .insert({
      league_id: c.v.league.id,
      author_id: c.viewer.id,
      // The Super Admin writes as the site, and keeps their own address out of it.
      author_name: c.v.asSuperAdmin ? 'Overtime Leagues' : (c.v.mine?.manager_name ?? c.viewer.name),
      reply_to: c.v.asSuperAdmin ? null : c.viewer.email || null,
      subject: p.data.subject,
      body: p.data.body,
    })
    .select('id')
    .single()
  if (error) {
    console.error('league message:', error.message)
    return { error: 'Your message was not sent. Try again.' }
  }
  const people = await claimUpdateEmails(c.db, data.id).catch((e) => {
      console.error('league messages:', e)
      return []
    }),
    { count } = await c.db
      .from('entries')
      .select('id', { count: 'exact', head: true })
      .eq('league_id', c.v.league.id)
      .eq('recap_emails', true)
      .not('user_id', 'is', null),
    wanted = count ?? 0
  after(() => sendUpdateEmails(c.db, people).catch((e) => console.error('league messages:', e)))
  await c.log('message.sent')
  c.done()
  return {
    notice:
      people.length >= wanted
        ? 'Posted, and on its way by email.'
        : `Posted. ${people.length} of ${wanted} emails are going out now. The rest follow as the site’s daily email limit allows.`,
  }
}
/** A message, not a setting, so it can still change during the games. */
export async function saveAnnouncement(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    text = z
      .string()
      .trim()
      .max(500, 'Keep the announcement under 500 characters.')
      .safeParse(form.get('announcement') ?? '')
  if (!text.success) return { error: first(text.error) }
  const { error } = await c.db
    .from('leagues')
    .update({ announcement: text.data || null })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Your announcement was not saved.' }
  await c.log('league.announcement')
  c.done()
  return { notice: text.data ? 'Announcement posted.' : 'Announcement removed.' }
}
export async function updateMoney(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  if (c.v.locked) return { error: STARTED }
  const fee = readDollars(String(form.get('fee') ?? '')),
    split = z.enum(PRIZE_SPLITS.map((x) => x.value)).safeParse(form.get('split'))
  if (fee === null) return { error: 'Enter the entry fee in dollars and cents, like $10.00.' }
  if (fee > 100_000) return { error: 'Entry fees top out at $1,000.' }
  if (!split.success) return { error: 'Choose how prizes get paid out.' }
  const { error } = await c.db
    .from('leagues')
    .update({ entry_fee_cents: fee, prize_split: readSplit(split.data) })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Those settings were not saved.' }
  await c.log('league.money')
  c.done()
  return { notice: 'Entry fee and prizes saved.' }
}
export async function updatePayments(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  if (c.v.locked) return { error: STARTED }
  const note = z
      .string()
      .trim()
      .max(300, 'Keep the payment note under 300 characters.')
      .safeParse(form.get('note') ?? ''),
    m = parseMethods((t) => form.get(t))
  if (!note.success) return { error: first(note.error) }
  if ('error' in m) return m
  const { error } = await c.db
    .from('leagues')
    .update({ payment_note: note.data || null, payment_methods: m.methods })
    .eq('id', c.v.league.id)
  if (error) return { error: 'Your payment details were not saved.' }
  await c.log('league.payments')
  c.done()
  return { notice: 'Payment details saved.' }
}
/** The invite link always works until the league is full or rosters lock, so saving here also reopens a paused league. */
export async function updateJoining(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    max = Number(form.get('max'))
  if (c.v.locked) return { error: STARTED }
  // A league can keep the exact number from its request, even though the list goes by fives.
  if (!TEAM_LIMITS.includes(max) && max !== c.v.league.max_teams) return { error: 'Choose a number from the list.' }
  if (max < c.v.entries.length)
    return { error: `You already have ${c.v.entries.length} teams. Choose a number at or above that.` }
  const { error } = await c.db.from('leagues').update({ joining_open: true, max_teams: max }).eq('id', c.v.league.id)
  if (error) return { error: 'Those settings were not saved.' }
  await c.log('league.joining')
  c.done()
  return { notice: 'Saved.' }
}
/**
 * Emails one person the invite link. This is the only way a League Manager can make the site
 * write to a stranger, so it takes an approved manager and is capped by address, person and site.
 */
export async function sendInvite(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form),
    site = process.env.NEXT_PUBLIC_APP_URL,
    instead = 'Copy your invite link and send it to them yourself instead.'
  if (!(await mayCreate(c.viewer))) return { error: `Emailed invites are turned off for your account. ${instead}` }
  const league = await getInvite(c.v.league.invite_code)
  if (!league) return { error: 'Reload the page and try again.' }
  if (league.closed === 'full')
    return { error: `Your league is full at ${league.teams} teams. Raise the maximum in League Settings first.` }
  if (league.closed) return { error: CLOSED[league.closed] }
  const email = readEmail(form)
  if (!email.success) return { error: first(email.error) }
  if (!process.env.RESEND_API_KEY || !site) return { error: `That invite didn’t send. ${instead}` }
  if (await tooMany('invite-to', INVITES_PER_ADDRESS, DAY, email.data))
    return { error: `They’ve already been emailed today. ${instead}` }
  if (await tooMany('invite-by', INVITES_PER_PERSON, DAY, c.viewer.id))
    return { error: `You can email ${INVITES_PER_PERSON} invites a day. ${instead}` }
  if (await tooMany('invite-day', INVITES_PER_SITE, DAY, 'site'))
    return { error: `We’ve sent all the invites we can today. ${instead}` }
  const sent = await sendEmail(
    email.data,
    inviteEmail({
      site,
      code: c.v.league.invite_code,
      league: c.v.league.name,
      fee_cents: c.v.league.entry_fee_cents,
      // The Super Admin invites as the site, and keeps their own address out of it.
      manager: c.v.asSuperAdmin ? null : (c.v.mine?.manager_name ?? c.viewer.name),
      reply_to: c.v.asSuperAdmin ? null : c.viewer.email || null,
    }),
    `invite/${randomUUID()}`,
  )
  if (!sent.ok) {
    console.error('invite:', sent.error)
    return { error: `That invite didn’t send. ${instead}` }
  }
  await c.log('invite.sent')
  c.done()
  return { notice: `Invite sent to ${email.data}.` }
}
/** Only before lock, and only after typing the name. Teams, drafts and the log go with it. */
export async function deleteLeague(_: FormState, form: FormData): Promise<FormState> {
  const c = await commish(form)
  if (c.v.locked) return { error: 'A league can’t be deleted after rosters lock.' }
  if (String(form.get('typed') ?? '').trim() !== c.v.league.name)
    return { error: 'Type the league name exactly to delete it.' }
  const { error } = await c.db.from('leagues').delete().eq('id', c.v.league.id)
  if (error) return { error: 'The league was not deleted. Try again.' }
  redirect('/dashboard')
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
