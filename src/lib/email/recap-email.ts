/**
 * A recap as an email: words, headings and lists, with no tables and no pictures,
 * so it reads the same in every mail app. The full standings stay on the leaderboard.
 */
import { TEAM_EMAIL } from '@/content/contact'
import { HOST } from '@/content/host'
import type { RecapBlock } from '@/lib/recap/blocks'
import { literal, plain, spans } from '@/lib/recap/rich'
import { roundName } from '@/lib/season/config'

export interface Mail {
  subject: string
  html: string
  text: string
  headers: Record<string, string>
  /** Blitz, unless it says otherwise. */ from?: string
  reply_to?: string
}
export interface RecapEmailInput {
  site: string
  league: { slug: string; name: string }
  recap: { round: number; title: string; summary: string; body: RecapBlock[]; commissioner_note?: string | null }
  /** Opens the page where one tap stops these. */ token: string
}
export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
const rich = (s: string) =>
  spans(s)
    .map((x) => (x.bold ? `<strong>${esc(x.text)}</strong>` : x.italic ? `<em>${esc(x.text)}</em>` : esc(x.text)))
    .join('')

type Part =
  | { kind: 'h'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'link'; text: string; href: string }

function parts({ site, league, recap }: RecapEmailInput): Part[] {
  return recap.body.flatMap((b): Part[] => {
    switch (b.type) {
      case 'heading':
        return [{ kind: 'h', text: b.text }]
      case 'paragraph':
        return [{ kind: 'p', text: b.text }]
      case 'list':
        return [{ kind: 'list', ordered: b.ordered, items: b.items }]
      case 'stat':
        return [{ kind: 'p', text: `**${b.label}: ${b.value}.** ${b.note ?? ''}`.trim() }]
      case 'games':
        return [
          {
            kind: 'list',
            ordered: false,
            items: b.games.map((g) => {
              const home = g.home_score >= g.away_score,
                [w, ws, l, ls] = home
                  ? [g.home, g.home_score, g.away, g.away_score]
                  : [g.away, g.away_score, g.home, g.home_score]
              return `**${w} ${ws}**, ${l} ${ls}${g.ot ? ' (overtime)' : ''}`
            }),
          },
        ]
      case 'table': {
        const top = b.rows.filter((r) => r.rank <= 3).slice(0, 5),
          // A tie would make an automatic 1, 2, 3 wrong, so then the places are written out.
          clean = top.every((r, n) => r.rank === n + 1)
        return [
          {
            kind: 'list',
            ordered: clean,
            items: top.map(
              (r) =>
                `${clean ? '' : `${r.rank}. `}**${literal(r.name)}** (${literal(r.manager)}), ${r.total.toFixed(1)} points`,
            ),
          },
          { kind: 'link', text: 'See where everybody else landed', href: `${site}/l/${league.slug}` },
        ]
      }
      case 'call':
        return [
          { kind: 'h', text: `${HOST.first}’s Lock of the Century` },
          { kind: 'p', text: b.text },
        ]
      // A pull quote repeats a line the reader has already had.
      case 'quote':
        return []
    }
  })
}

export function recapEmail(i: RecapEmailInput): Mail {
  const { site, league, recap } = i,
    board = `${site}/l/${league.slug}`,
    page = `${board}/recaps/${recap.round}`,
    stop = `${site}/email/${i.token}`,
    note = recap.commissioner_note?.trim(),
    body = parts(i),
    when = `${roundName(recap.round)} recap`,
    why = `You’re getting this because you have a team in ${league.name} on Overtime Leagues.`,
    link = (href: string, text: string) => `<a href="${esc(href)}" style="color:#1c478f">${esc(text)}</a>`,
    P = (inner: string) => `<p style="margin:0 0 18px">${inner}</p>`
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(recap.title)}</title></head>
<body style="margin:0;padding:0">
<div style="display:none;max-height:0;overflow:hidden">${esc(recap.summary)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>
<div style="max-width:600px;margin:0 auto;padding:24px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6">
<h1 style="font-size:28px;line-height:1.2;margin:0 0 12px">${esc(recap.title)}</h1>
${P(`<em>${esc(recap.summary)}</em>`)}
${P(`${when} by <strong>${esc(HOST.name)}</strong>, ${esc(HOST.title)}<br>${link(page, 'Read the full recap on your league page')}`)}
${note ? P(`<strong>A note from your League Manager:</strong><br>${esc(note).replace(/\n/g, '<br>')}`) : ''}
${body
  .map((x) => {
    if (x.kind === 'h') return `<h2 style="font-size:21px;line-height:1.3;margin:32px 0 10px">${esc(x.text)}</h2>`
    if (x.kind === 'p') return P(rich(x.text))
    if (x.kind === 'link') return P(link(x.href, x.text))
    const tag = x.ordered ? 'ol' : 'ul'
    return `<${tag} style="margin:0 0 18px;padding-left:24px">${x.items.map((t) => `<li style="margin:0 0 8px">${rich(t)}</li>`).join('')}</${tag}>`
  })
  .join('\n')}
${P(link(board, 'Open the full leaderboard'))}
<p style="margin:36px 0 0;font-size:13px;line-height:1.5;color:#576374">${esc(why)} <a href="${esc(stop)}" style="color:#576374">Stop emails from this league</a>.</p>
</div></body></html>`
  const text = [
    recap.title.toUpperCase(),
    recap.summary,
    `${when} by ${HOST.name}, ${HOST.title}`,
    `Read the full recap on your league page:\n${page}`,
    note && `A note from your League Manager:\n${note}`,
    ...body.map((x) =>
      x.kind === 'h'
        ? `\n${x.text.toUpperCase()}`
        : x.kind === 'p'
          ? plain(x.text)
          : x.kind === 'link'
            ? `${x.text}:\n${x.href}`
            : x.items.map((t, n) => `${x.ordered ? `${n + 1}.` : '-'} ${plain(t)}`).join('\n'),
    ),
    `Open the full leaderboard:\n${board}`,
    `---\n${why}\nStop emails from this league: ${stop}`,
  ]
    .filter(Boolean)
    .join('\n\n')
  return {
    // The headline alone, so it reads like news. The round is in the byline.
    subject: recap.title,
    reply_to: TEAM_EMAIL,
    html,
    text,
    headers: {
      // Gives Gmail and Apple Mail their own unsubscribe button.
      'List-Unsubscribe': `<${site}/api/email/stop/${i.token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}
