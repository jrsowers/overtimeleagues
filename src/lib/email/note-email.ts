/** Short emails: a heading, plain paragraphs and one link. Everything typed by a person is escaped. */
import { esc, type Mail } from './recap-email'

const FROM = 'Overtime Leagues <updates@overtimeleagues.com>'
const P = (inner: string) => `<p style="margin:0 0 18px">${inner}</p>`
interface Note {
  subject: string
  heading: string
  /** Blank lines start a new paragraph. */ text: string
  link: { href: string; text: string }
  footer: string
}
function note({ subject, heading, text, link, footer }: Note, stop?: { page: string; post: string }): Mail {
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
${P(`<a href="${esc(link.href)}" style="color:#1c478f">${esc(link.text)}</a>`)}
<p style="margin:36px 0 0;font-size:13px;line-height:1.5;color:#576374">${esc(footer)}${stop ? ` <a href="${esc(stop.page)}" style="color:#576374">Stop emails from this league</a>.` : ''}</p>
</div></body></html>`,
    text: [
      heading.toUpperCase(),
      ...paragraphs,
      `${link.text}:\n${link.href}`,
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
        link: { href: `${i.site}/l/${i.league.slug}/recaps`, text: 'See it on your league page' },
        footer: `${who[0].toUpperCase()}${who.slice(1)}, wrote this message. You’re getting it because you have a team in ${i.league.name} on Overtime Leagues.`,
      },
      { page: `${i.site}/email/${i.token}`, post: `${i.site}/api/email/stop/${i.token}` },
    ),
    ...(i.update.reply_to ? { reply_to: i.update.reply_to } : {}),
  }
}
export const approvedEmail = (site: string, r: { name: string; email: string }) =>
  note({
    subject: 'You can start your Overtime League',
    heading: 'You’re approved',
    text: `Hi ${r.name},\n\nYour request to start an Overtime League is approved. Sign in with this email address (${r.email}), then name your league and share the invite link with your players.`,
    link: { href: `${site}/leagues/new`, text: 'Create your league' },
    footer: 'You’re getting this because you asked to start a league at overtimeleagues.com.',
  })
export const requestEmail = (site: string, r: { name: string; teams: number; paid: boolean }) =>
  note({
    subject: 'New request to start an Overtime League',
    heading: 'Someone wants to start a league',
    text: `${r.name} is planning ${r.teams} teams in a ${r.paid ? 'paid' : 'free'} league.`,
    link: { href: `${site}/admin`, text: 'Review the request' },
    footer: 'You’re getting this because you’re the Super Admin of Overtime Leagues.',
  })
