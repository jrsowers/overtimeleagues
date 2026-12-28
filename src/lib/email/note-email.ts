/** Short emails: a heading, plain paragraphs and a link or two. Everything typed by a person is escaped. */
import { money } from '@/lib/format'
import { MONEY, payLabels, type Money } from '@/lib/league-request'
import { MAX_RUN } from '@/lib/limits'
import { METHODS } from '@/lib/payments/methods'
import { esc, type Mail } from './recap-email'

const FROM = 'Overtime Leagues <updates@overtimeleagues.com>'
const P = (inner: string) => `<p style="margin:0 0 18px">${inner}</p>`
interface Note {
  subject: string
  heading: string
  /** Blank lines start a new paragraph. */ text: string
  /** A labeled list under the text. */ facts?: [label: string, value: string][]
  links: { href: string; text: string }[]
  footer: string
}
function note(
  { subject, heading, text, facts = [], links, footer }: Note,
  stop?: { page: string; post: string },
): Mail {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return {
    from: FROM,
    subject,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0">
<div style="max-width:600px;margin:0 auto;padding:24px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6">
<h1 style="font-size:26px;line-height:1.25;margin:0 0 16px">${esc(heading)}</h1>
${paragraphs.map((p) => P(esc(p).replace(/\n/g, '<br>'))).join('\n')}
${facts.length ? P(facts.map(([k, v]) => `<strong>${esc(k)}:</strong> ${esc(v).replace(/\n/g, '<br>')}`).join('<br>')) : ''}
${links.map((l) => P(`<a href="${esc(l.href)}" style="color:#1c478f;font-weight:600">${esc(l.text)}</a>`)).join('\n')}
<p style="margin:36px 0 0;font-size:13px;line-height:1.5;color:#576374">${esc(footer)}${stop ? ` <a href="${esc(stop.page)}" style="color:#576374">Stop emails from this league</a>.` : ''}</p>
</div></body></html>`,
    text: [
      heading.toUpperCase(),
      ...paragraphs,
      ...(facts.length ? [facts.map(([k, v]) => `${k}: ${v}`).join('\n')] : []),
      ...links.map((l) => `${l.text}:\n${l.href}`),
      `---\n${footer}${stop ? `\nStop emails from this league: ${stop.page}` : ''}`,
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
    ...(i.update.reply_to ? { reply_to: i.update.reply_to } : {}),
  }
}
const hello = (name: string) => `Hi ${name.trim().split(/\s+/)[0]},`
const ASKED =
  'You’re getting this because this address was used to request a league at overtimeleagues.com. If that wasn’t you, you can ignore this email.'
export function approvedEmail(
  site: string,
  r: { name: string; email: string; league_name: string; money: string; pay_by: string[] },
) {
  const apps = METHODS.filter((m) => r.money !== 'free' && r.pay_by.includes(m.type)).map((m) => m.name)
  return note({
    subject: 'You’re approved to start an Overtime League',
    heading: 'You’re approved',
    text: `${hello(r.name)}

You’re now a League Manager, and ${r.league_name} is set up with the details you sent us.

Sign in with this email address (${r.email}) to open it.${apps.length ? ` First, go to League Settings and add your ${new Intl.ListFormat('en-US').format(apps)} details so people can pay you.` : ''}

Then share the invite link with your players. Everyone builds one roster, and rosters lock an hour before the first Wild Card kickoff.

You can change anything about your league until rosters lock, and you can run up to ${MAX_RUN} leagues this postseason.`,
    links: [{ href: `${site}/dashboard`, text: 'Open your league' }],
    footer: ASKED,
  })
}
export const deniedEmail = (site: string, r: { name: string }) =>
  note({
    subject: 'About your Overtime League request',
    heading: 'We can’t approve your league right now',
    text: `${hello(r.name)}

Thanks for asking to start an Overtime League. We weren’t able to approve your request.

If you’d like to try again, send a new request and tell us a bit more about yourself. A link that clearly shows who you are helps most.

You can still play this postseason. All you need is an invite link from someone who’s running a league.`,
    links: [{ href: `${site}/start`, text: 'Send a new request' }],
    footer: ASKED,
  })
/** Everything on the form, and links to answer it. No Reply-To: a reply would quote those links to the applicant. */
export const requestEmail = (
  site: string,
  r: {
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
  },
  token: string,
) =>
  note({
    subject: `New League Request From ${r.name}`,
    heading: `New league request from ${r.name}`,
    text: '',
    facts: [
      ['Name', r.name],
      ['Email', `${r.email}${r.signed_in ? '' : ' (not confirmed yet)'}`],
      ['Example of credibility', r.proof],
      ['Heard about us', r.heard],
      ['League name', r.league_name],
      ['Number of teams', String(r.teams)],
      ['Free or paid', MONEY[r.money as Money]],
      ...(r.money === 'free'
        ? []
        : ([
            [
              'Expected entry fee',
              r.fee_cents
                ? `${money(r.fee_cents)} (${money(r.fee_cents * r.teams)} estimated prize pool)`
                : 'Not decided',
            ],
            ['Ways to pay', payLabels(r.pay_by, r.pay_other) || 'Not decided'],
          ] as [string, string][])),
      ['Playing too', r.team_name ? `Yes, as ${r.team_name}` : 'No'],
    ],
    links: [
      { href: `${site}/request/${token}?do=approve`, text: 'Approve Request' },
      { href: `${site}/request/${token}?do=deny`, text: 'Deny Request' },
    ],
    footer:
      'Either link opens a page with one button to confirm, and you don’t need to sign in. Don’t forward this email: anyone who has it can answer the request.',
  })
