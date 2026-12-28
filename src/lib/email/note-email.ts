/** Short emails: a heading, plain paragraphs and a link or two. Everything typed by a person is escaped. */
import { FOUNDER_EMAIL, TEAM_EMAIL } from '@/content/contact'
import { money } from '@/lib/format'
import { MONEY, payLabels, type Money } from '@/lib/league-request'
import { esc, type Mail } from './recap-email'

const FROM = 'Overtime Leagues <updates@overtimeleagues.com>'
const FOUNDER = 'James Sowers',
  ROLE = 'Founder',
  COMPANY = 'Overtime Leagues'
const PS =
  'P.S. — Have feedback or an idea for Overtime Leagues? Send it directly to me at any time. Just reply to this email.'
const label = (k: string) => (k.endsWith('?') ? k : `${k}:`)
const P = (inner: string) => `<p style="margin:0 0 18px">${inner}</p>`
interface Note {
  subject: string
  heading?: string
  /** Blank lines start a new paragraph. */ text: string
  /** A labeled list under the text. */ facts?: [label: string, value: string][]
  links: { href: string; text: string }[]
  /** A last line under the links. */ after?: string
  /** From the founder's own address, signed and linked to this homepage, with a P.S. asking for feedback. */ signed?: string
  footer?: string
}
function note(
  { subject, heading, text, facts = [], links, after, signed, footer }: Note,
  stop?: { page: string; post: string },
): Mail {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return {
    from: signed ? `${FOUNDER} <${FOUNDER_EMAIL}>` : FROM,
    subject,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0">
<div style="max-width:600px;margin:0 auto;padding:24px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6">
${heading ? `<h1 style="font-size:26px;line-height:1.25;margin:0 0 16px">${esc(heading)}</h1>` : ''}
${paragraphs.map((p) => P(esc(p).replace(/\n/g, '<br>'))).join('\n')}
${facts.length ? P(facts.map(([k, v]) => `<strong>${esc(label(k))}</strong> ${esc(v).replace(/\n/g, '<br>')}`).join('<br>')) : ''}
${links.map((l) => P(`<a href="${esc(l.href)}" style="color:#1c478f;font-weight:600">${esc(l.text)}</a>`)).join('\n')}
${after ? P(esc(after)) : ''}
${signed ? P(`<strong>${FOUNDER}</strong>, <em>${ROLE}</em><br><a href="${esc(signed)}" style="color:#1c478f">${COMPANY}</a>`) + P(esc(PS)) : ''}
${footer ? `<p style="margin:36px 0 0;font-size:13px;line-height:1.5;color:#576374">${esc(footer)}${stop ? ` <a href="${esc(stop.page)}" style="color:#576374">Stop emails from this league</a>.` : ''}</p>` : ''}
</div></body></html>`,
    text: [
      ...(heading ? [heading.toUpperCase()] : []),
      ...paragraphs,
      ...(facts.length ? [facts.map(([k, v]) => `${label(k)} ${v}`).join('\n')] : []),
      ...links.map((l) => `${l.text}:\n${l.href}`),
      ...(after ? [after] : []),
      ...(signed ? [`${FOUNDER}, ${ROLE}\n${COMPANY}: ${signed}`, PS] : []),
      ...(footer ? [`---\n${footer}${stop ? `\nStop emails from this league: ${stop.page}` : ''}`] : []),
    ].join('\n\n'),
    headers: stop
      ? { 'List-Unsubscribe': `<${stop.post}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
      : {},
  }
}
/** The words are a person's own, so the email always says who sent it: the League Manager, or us. */
export function updateEmail(i: {
  site: string
  league: { slug: string; name: string }
  update: { subject: string; body: string; author_name: string | null; reply_to: string | null }
  /** False when the Super Admin wrote it. */ fromManager: boolean
  token: string
}): Mail {
  const who = !i.fromManager
    ? 'the Overtime Leagues team'
    : i.update.author_name
      ? `${i.update.author_name}, your League Manager`
      : 'your League Manager'
  return {
    ...note(
      {
        subject: `${i.league.name}: ${i.update.subject}`,
        heading: i.update.subject,
        text: `From ${who} in ${i.league.name}\n\n${i.update.body}`,
        links: [{ href: `${i.site}/l/${i.league.slug}/recaps`, text: 'See it on your league page' }],
        footer: `${who[0].toUpperCase()}${who.slice(1)}, wrote this message. You’re getting it because you have a team in ${i.league.name} on Overtime Leagues.`,
      },
      { page: `${i.site}/email/${i.token}`, post: `${i.site}/api/email/stop/${i.token}` },
    ),
    reply_to: i.update.reply_to ?? TEAM_EMAIL,
  }
}
const hello = (name: string) => `Hey ${name.trim().split(/\s+/)[0]},`
export interface Request {
  name: string
  email: string
  proof: string
  heard: string
  league_name: string
  teams: number
  money: string
  fee_cents: number
  pay_by: string[]
  pay_other: string | null
  team_name: string | null
  signed_in: boolean
}
/** Every answer on the form, in the order it was asked. */
const answers = (r: Request, who: 'You' | 'They', email = r.email): [string, string][] => [
  [who === 'You' ? 'Your Name' : 'Name', r.name],
  [who === 'You' ? 'Your Email Address' : 'Email Address', email],
  ['Example Of Credibility', r.proof],
  [`How ${who} Heard About Us`, r.heard],
  ['League Name', r.league_name],
  ['Number Of Teams Playing', String(r.teams)],
  ['Free Or Paid?', MONEY[r.money as Money]],
  ...(r.money === 'free'
    ? []
    : ([
        ['Expected Entry Fee', r.fee_cents ? `${money(r.fee_cents)} per team` : 'Not decided'],
        ...(r.fee_cents ? [['Estimated Prize Pool', money(r.fee_cents * r.teams)]] : []),
        [`How People Can Pay ${who === 'You' ? 'You' : 'Them'}`, payLabels(r.pay_by, r.pay_other) || 'Not decided'],
      ] as [string, string][])),
  [who === 'You' ? 'Are You Playing Too?' : 'Are They Playing Too?', r.team_name ? 'Yes' : 'No'],
  ...(r.team_name ? ([[who === 'You' ? 'Your Team Name' : 'Team Name', r.team_name]] as [string, string][]) : []),
]
/**
 * Goes to the address they typed, which may not be theirs, so it says so. The caller sends
 * one per new or changed request, and only so many a day.
 */
export const receivedEmail = (site: string, r: Request) =>
  note({
    subject: 'We got your Overtime League request',
    text: `${hello(r.name)}

Thanks for applying to start an Overtime League! Your request is in, and I’ll email you as soon as I’ve had a chance to review it.

Here’s everything you submitted:`,
    facts: answers(r, 'You'),
    links: [{ href: `${site}/login?next=/start`, text: 'Change My Request' }],
    signed: site,
    footer:
      'You’re getting this because this address was used to request a league at overtimeleagues.com. If that wasn’t you, you can ignore this email.',
  })
// The owner wrote the next two word for word. Don't reword them. The P.S. was the owner's idea too.
export const approvedEmail = (site: string, r: { name: string; email: string }) =>
  note({
    subject: 'You’re approved to start an Overtime League!',
    text: `${hello(r.name)}

Good news! Your request to start your own Overtime League has been approved.

You can now sign in with this email address (${r.email}) to get your settings dialed in and share the invite link with anyone who wants to join.

All rosters lock an hour before the first Wild Card kickoff, so don’t waste time!`,
    links: [{ href: `${site}/dashboard`, text: 'Create Your League Today' }],
    signed: site,
  })
export const deniedEmail = (site: string, r: { name: string }) =>
  note({
    subject: 'About your Overtime League request',
    text: `${hello(r.name)}

Thanks for applying to be able to start an Overtime League.

Unfortunately, we weren’t able to approve your request. This usually happens because we didn’t have enough information about you or your league to approve with confidence.

If you’d like to try again, send a new request and tell us a little bit more about who’s playing, what the stakes are, and why you want to play. A link that clearly shows who you are and what you’re about improves your chances the most.

I hope this doesn’t come across the wrong way. We’re just trying to make sure every league on our platform is providing the best experience possible for its participants.`,
    links: [{ href: `${site}/start`, text: 'Submit A New Request' }],
    after: 'Hope to see your name in my inbox again soon!',
    signed: site,
  })
/** One invite to a league, asked for by its League Manager. It goes to someone who may never have heard of us. */
export const inviteEmail = (i: {
  site: string
  code: string
  league: string
  fee_cents: number
  /** Null when the Super Admin sent it. */ manager: string | null
  reply_to: string | null
}): Mail => ({
  ...note({
    subject: i.manager ? `${i.manager} invited you to join ${i.league}` : `You’re invited to join ${i.league}`,
    text: `Hey there,

${i.manager ? `${i.manager} invited you` : 'You’re invited'} to play in ${i.league}, a fantasy football league for the NFL playoffs.

Pick 16 players once, with at least one from each of the 14 playoff teams. There’s no draft and nothing to manage after that. Whoever has the most points after the Super Bowl wins.`,
    facts: [['Entry Fee', i.fee_cents ? `${money(i.fee_cents)} per team, paid to your League Manager` : 'Free']],
    links: [{ href: `${i.site}/join/${i.code}`, text: 'Join The League' }],
    footer: `You’re getting this because ${i.manager ?? 'someone'} entered your email address at overtimeleagues.com. If you don’t know them or don’t want to play, you can ignore this email.`,
  }),
  reply_to: i.reply_to ?? TEAM_EMAIL,
})
/** What someone wrote at /feedback, for the owner. A reply goes to the address they gave. */
export const feedbackEmail = (f: { name: string; email: string; body: string; signed_in: boolean }): Mail => ({
  ...note({
    subject: `Feedback From ${f.name}`,
    text: f.body,
    facts: [
      ['From', f.name],
      ['Email Address', `${f.email}${f.signed_in ? '' : ' (not confirmed)'}`],
    ],
    links: [],
    footer: 'Sent from the form at overtimeleagues.com/feedback. Reply to this email to answer them.',
  }),
  reply_to: f.email,
})
/** Everything on the form, and links to answer it. No Reply-To: a reply would quote those links to the applicant. */
export const requestEmail = (site: string, r: Request, token: string) =>
  note({
    subject: `New League Request From ${r.name}`,
    heading: `New league request from ${r.name}`,
    text: '',
    facts: answers(r, 'They', `${r.email}${r.signed_in ? '' : ' (not confirmed yet)'}`),
    links: [
      { href: `${site}/request/${token}?do=approve`, text: 'Approve Request' },
      { href: `${site}/request/${token}?do=deny`, text: 'Deny Request' },
    ],
    footer:
      'Either link opens a page with one button to confirm, and you don’t need to sign in. Don’t forward this email: anyone who has it can answer the request.',
  })
