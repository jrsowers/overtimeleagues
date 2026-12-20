/**
 * Blitz Kensington's automatic recap. No AI: every sentence is a template around a
 * computed fact, with a few versions of each line so two leagues, or two weeks,
 * do not read the same. A hand-written recap replaces this one when there is
 * time for it (.claude/skills/overtime-recap).
 *
 * Jokes are about picks and results only, never about a person, and managers are
 * never given a pronoun.
 */
import { HOST } from '@/content/host'
import type { BoardRow } from '@/lib/scoring/board'
import { popularity } from '@/lib/scoring/board'
import { roundName } from '@/lib/season/config'
import { eliminations, type GameRow } from '@/lib/season/status'
import { gamesBlock, standingsBlock } from './as-of'
import type { Recap, RecapBlock } from './blocks'

export interface RecapContext {
  /** Games through this round. */ games: GameRow[]
  /** Team code to nickname, e.g. GB to Packers. */ nicknames: Map<string, string>
  /** Keeps one league's wording stable from run to run. */ seed: string
  /** Who Blitz said would lead by now, from the last recap. */ lastCall?: string | null
}

const f = (n: number) => n.toFixed(1)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const list = (a: string[]) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)
const p = (text: string): RecapBlock => ({ type: 'paragraph', text })
const h = (text: string): RecapBlock => ({ type: 'heading', text })

function hash(s: string) {
  let n = 2166136261
  for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619)
  // FNV leaves the low bits weak, and the low bits choose the line.
  n ^= n >>> 15
  n = Math.imul(n, 2246822507)
  return (n ^ (n >>> 13)) >>> 0
}
/** The same slot walks through its lines round by round, so one never repeats until all are used. */
const picker =
  (seed: string, round: number) =>
  (slot: string, lines: string[]): string =>
    lines[(hash(`${seed}:${slot}`) + round) % lines.length]

/** The team most likely to lead after the next round: points so far, plus an average week for everyone still alive. */
export function hostPick(rows: BoardRow[], round: number): BoardRow {
  const played = rows.flatMap((r) => r.roster.map((x) => x.rounds[round - 1])).filter((x) => x !== null),
    avg = played.length ? played.reduce((t, x) => t + x, 0) / played.length : 0
  const guess = (r: BoardRow) => r.total + r.remaining * avg
  return [...rows].sort((a, b) => guess(b) - guess(a) || a.rank - b.rank)[0]
}

/** `board` must be built as of the end of `round`, with later rounds left out. */
export function generateRecap(board: BoardRow[], round: number, ctx: RecapContext): Recap | null {
  const rows = board.filter((r) => r.roster.length)
  if (!rows.length) return null
  const say = picker(ctx.seed, round),
    i = round - 1,
    final = round === 4,
    week = final ? 'the Super Bowl' : `${roundName(round)} weekend`,
    body: RecapBlock[] = []
  const byWeek = [...rows].sort((a, b) => b.rounds[i] - a.rounds[i]),
    hot = byWeek[0],
    cold = byWeek.at(-1)!,
    leaders = rows.filter((r) => r.rank === 1),
    leader = leaders[0],
    second = rows.find((r) => r.rank > 1),
    last = rows.at(-1)!,
    lead = second ? leader.total - second.total : 0,
    tied = leaders.length > 1

  // ---- Opening
  const opener = final
    ? tied
      ? `The confetti is down, and we have a tie. ${list(leaders.map((l) => l.team_name))} finished level on every tiebreaker we own at ${f(leader.total)} points, so they share the title and, I assume, custody of the trophy.`
      : say('champ', [
          `Four rounds, sixteen players, no waivers and no mercy, and when the confetti settled ${leader.team_name} was standing in it with ${f(leader.total)} points. Somebody get ${leader.manager_name} a trophy and a lozenge, because the bragging starts now and does not stop until August.`,
          `It is over, it is official and it is going to be unbearable: ${leader.team_name} wins the whole thing with ${f(leader.total)} points. ${leader.manager_name} is a champion, and the rest of you are the people who get to hear about it.`,
        ])
    : say('open', [
        `I have been in this chair for a lot of playoff weekends, and I can say with total confidence that ${week} was one of them. ${hot.team_name} dropped ${f(hot.rounds[i])} on this league like a piano out of a fourth-floor window. ${cold.id === hot.id ? '' : `${cold.team_name} scored ${f(cold.rounds[i])}, and was standing under it.`}`,
        `It is ${HOST.first}, it is ${week}, and it could go ALL. THE. WAY. ${hot.team_name} rumbled, bumbled and stumbled to ${f(hot.rounds[i])} points, the best score in the building.${cold.id === hot.id ? '' : ` ${cold.team_name} skipped the rumbling and went straight to the other two, with ${f(cold.rounds[i])}.`}`,
        `My suit is pressed, my teeth are in and ${week} is in the books. ${hot.team_name} led everybody with ${f(hot.rounds[i])} points.${cold.id === hot.id ? '' : ` ${cold.team_name} finished with ${f(cold.rounds[i])}, a number I would have asked the producers to double-check if it weren’t so in character.`}`,
      ])
  body.push(p(`${HOST.greeting} ${opener}`.trim()))
  if (ctx.lastCall && !tied) {
    const hit = ctx.lastCall === leader.team_name
    body.push(
      p(
        hit
          ? say('hit', [
              `And let the record show that your old pal ${HOST.first} told you ${leader.team_name} would be on top. I will be signing autographs by the craft services table.`,
              `You may recall that I picked ${leader.team_name} right here last time. You may also recall laughing. I’ll wait.`,
            ])
          : say('miss', [
              `Last time, I guaranteed you ${ctx.lastCall} in first place. I have reviewed the tape, and I would like to blame the teleprompter.`,
              `I did say ${ctx.lastCall} would be leading by now. In my defense, I say a lot of things, and most of them are about my hair.`,
            ]),
      ),
    )
  }

  // ---- The real games, and who they cost
  const played = ctx.games.filter((g) => g.round === round && g.state === 'post' && g.home && g.away)
  if (played.length) {
    body.push(h(final ? 'The big one' : 'Around the league'), gamesBlock(ctx.games, round))
    const out = eliminations(ctx.games),
      lost = [...out].filter(([, r]) => r === round).map(([team]) => team),
      toll = lost
        .map((team) => ({
          team: ctx.nicknames.get(team) ?? team,
          n: rows.reduce((t, r) => t + r.roster.filter((x) => x.team === team).length, 0),
        }))
        .sort((a, b) => b.n - a.n || a.team.localeCompare(b.team)),
      worst = toll[0]
    if (!final && worst?.n) {
      const total = toll.reduce((t, x) => t + x.n, 0)
      body.push(
        p(
          say('toll', [
            `The ${worst.team} going home hurt the most, taking ${plural(worst.n, 'roster spot')} in this league with them. Altogether ${total} of your picks are finished for the year. Lower the flags. Not all the way, we’ll need them again next week.`,
            `A moment of silence for the ${plural(total, 'pick')} in this league that just became spectators, including ${worst.n} who play for the ${worst.team}. They’re on a golf course now, and you’re still refreshing this page.`,
          ]),
        ),
      )
    }
  }

  // ---- Standings
  body.push(h(final ? 'The final standings' : 'The big board'), standingsBlock(rows, round))
  if (final && !tied && second)
    body.push(
      p(
        leader.decidedBy
          ? `${leader.team_name} and ${second.team_name} finished dead even, and it took the tiebreaker to separate them. ${second.manager_name} lost a league on a technicality, and I would love to have the microphones on for that car ride.`
          : say('runner', [
              `${second.team_name} finished ${f(lead)} points short. That’s one better pick. Just one. I bring it up only because ${second.manager_name} will be thinking about it in the shower until spring.`,
              `The winning margin was ${f(lead)} points over ${second.team_name}, who takes home second place and the traditional prize of being told it was a great season.`,
            ]),
      ),
    )
  else if (!final)
    body.push(
      p(
        tied
          ? `${list(leaders.map((l) => l.team_name))} are tied for the lead at ${f(leader.total)}, which means nobody is allowed to be smug yet.`
          : lead < 10 && second
            ? `${leader.team_name} leads by ${f(lead)}. That isn’t a lead, it’s a rounding error in a nice jacket, and ${second.team_name} is close enough to read the label.`
            : say('lead', [
                `${leader.team_name} is out in front by ${f(lead)}, and ${leader.manager_name} has surely been very normal about it in the group chat.`,
                `${leader.team_name} leads the way by ${f(lead)}. Comfortable? Sure. So was I, right before they moved me to weekends.`,
              ]),
      ),
    )

  // ---- Players
  const pool = popularity(rows).map((x) => ({
    ...x,
    pts: rows.flatMap((r) => r.roster).find((y) => y.player_id === x.player_id)!.rounds[i],
  }))
  const owners = (id: string) => rows.filter((r) => r.roster.some((x) => x.player_id === id)).map((r) => r.team_name)
  const did = pool.filter((x) => x.pts !== null) as ((typeof pool)[number] & { pts: number })[],
    best = [...did].sort((a, b) => b.pts - a.pts || a.count - b.count)[0]
  if (best) {
    const own = owners(best.player_id)
    body.push(h('The highlight reel'), {
      type: 'stat',
      label: 'Star of the show',
      value: `${best.name}, ${f(best.pts)} points`,
      note:
        own.length === rows.length
          ? 'On every single roster. Congratulations to everyone and therefore to no one.'
          : own.length === 1
            ? `Only ${own[0]} had this one. Take a bow.`
            : `On ${own.length} of ${rows.length} rosters. The rest of you were presumably saving a spot for somebody worse.`,
    })
    const gem = did.filter((x) => x.count === 1 && x.player_id !== best.player_id).sort((a, b) => b.pts - a.pts)[0]
    if (gem && gem.pts >= 8)
      body.push({
        type: 'stat',
        label: 'Nobody else saw it',
        value: `${gem.name}, ${f(gem.pts)} points`,
        note: `${owners(gem.player_id)[0]} was the only team brave enough. Genius and a lucky guess look identical from this desk.`,
      })
  }
  const bust = did
      .filter((x) => x.share >= 0.25 && x.position !== 'DEF' && x.position !== 'K')
      .sort((a, b) => a.pts - b.pts || b.count - a.count)[0],
    shame: RecapBlock[] = []
  if (bust && bust.pts < 8)
    shame.push({
      type: 'stat',
      label: 'Everybody’s bad idea',
      value: `${bust.name}, ${f(bust.pts)} points`,
      note: `${plural(bust.count, 'team')} looked at the whole playoff field and said, “That one.”`,
    })
  const solo = did
    .filter((x) => x.count === 1 && x.position !== 'DEF' && x.position !== 'K' && x.player_id !== bust?.player_id)
    .sort((a, b) => a.pts - b.pts)[0]
  if (solo && solo.pts < 5)
    shame.push({
      type: 'stat',
      label: 'All by yourself',
      value: `${solo.name}, ${f(solo.pts)} points`,
      note: `${owners(solo.player_id)[0]} found the one player nobody else wanted, and then found out why.`,
    })
  if (cold.id !== hot.id)
    shame.push(
      p(
        say('cold', [
          `And then there’s ${cold.team_name}, with ${f(cold.rounds[i])} for the week. ${cold.manager_name} picked sixteen players from the best teams in football, with no draft and nobody to fight over them, and this is what came back. I’ve seen better returns at a blackjack table, in a casino, on fire.`,
          `The low score belongs to ${cold.team_name}, at ${f(cold.rounds[i])}. ${cold.manager_name}, sweetheart, every good player was available. All of them. There was no line.`,
          `${cold.team_name} brought up the rear with ${f(cold.rounds[i])}. I don’t want to say ${cold.manager_name} mailed it in, because mail usually arrives.`,
        ]),
      ),
    )
  if (shame.length) body.push(h('The hall of shame'), ...shame)

  // ---- Movement
  if (round > 1) {
    const moves = rows.filter((r) => r.previousRank !== null).map((r) => ({ r, d: r.previousRank! - r.rank })),
      up = [...moves].sort((a, b) => b.d - a.d)[0],
      down = [...moves].sort((a, b) => a.d - b.d)[0],
      bits = [
        up?.d > 0 &&
          say('up', [
            `${up.r.team_name} jumped ${plural(up.d, 'spot')} to ${ordinal(up.r.rank)}, elbows out the whole way.`,
            `${up.r.team_name} climbed ${plural(up.d, 'spot')} to ${ordinal(up.r.rank)} and did not say excuse me once.`,
          ]),
        down?.d < 0 &&
          say('down', [
            `Going the other way, ${down.r.team_name} fell ${plural(-down.d, 'spot')} to ${ordinal(down.r.rank)}, and I swear I heard it from here.`,
            `${down.r.team_name} dropped ${plural(-down.d, 'spot')} to ${ordinal(down.r.rank)}. Gravity is undefeated, folks.`,
          ]),
      ].filter(Boolean) as string[]
    if (bits.length) body.push(h('Movers and fallers'), p(bits.join(' ')))
  }

  if (!final) {
    // ---- What is left, and the call
    const max = Math.max(...rows.map((r) => r.remaining)),
      min = Math.min(...rows.map((r) => r.remaining)),
      most = rows.filter((r) => r.remaining === max),
      least = rows.filter((r) => r.remaining === min),
      who = (a: BoardRow[], one: string, many: string) =>
        a.length > 3 ? `${a.length} teams ${many}` : `${list(a.map((r) => r.team_name))} ${a.length === 1 ? one : many}`
    body.push(
      h('Who’s still standing'),
      p(
        max === min
          ? `Every team has ${plural(max, 'player')} left. Nobody has an excuse, which has never stopped anybody in this league.`
          : `${who(most, 'has', 'have')} ${plural(max, 'player')} still alive, the most in the league. ${who(least, 'is', 'are')} down to ${min}, and at some point that stops being a roster and starts being a group text.`,
      ),
    )
    const pick = hostPick(rows, round),
      next = roundName(round + 1)
    body.push({
      type: 'call',
      pick: pick.team_name,
      text:
        pick.rank === 1
          ? `${pick.team_name} is still in first place after the ${next === 'Super Bowl' ? next : `${next} round`}. ${pick.manager_name} has the points and ${plural(pick.remaining, 'player')} left. Take it to the bank, and please don’t mention my name when you get there.`
          : `${pick.team_name} takes over first place in the ${next === 'Super Bowl' ? next : `${next} round`}. With ${plural(pick.remaining, 'player')} still alive, the math is on ${pick.manager_name}’s side, and so is the hair.`,
    })
  } else {
    body.push(
      p(
        say('bye', [
          `That’s the season, Sportsfans. To ${leader.team_name}, congratulations. To ${last.team_name}, way down there in ${ordinal(last.rank)}: somebody had to hold up the rest of the list. Same suit, same hair, next January.`,
          `So that’s a wrap. ${last.team_name} finishes ${ordinal(last.rank)}, and I want ${last.manager_name} to know that this league simply would not be the same shape without you. See you next January, Sportsfans.`,
        ]),
      ),
    )
  }

  const title = final
    ? tied
      ? 'Two parades, one trophy'
      : `All hail ${leader.team_name}`
    : leader.id === hot.id && !tied
      ? say('t1', [`${leader.team_name} runs the table`, `${leader.team_name} and everybody else`])
      : say('t2', [`${hot.team_name} kicks the door in`, `${hot.team_name} makes some noise`])
  const summary = final
    ? `${tied ? list(leaders.map((l) => l.team_name)) : leader.team_name} ${tied ? 'share' : 'takes'} the title with ${f(leader.total)} points. ${HOST.first} has thoughts about everyone else.`
    : `${hot.team_name} scored ${f(hot.rounds[i])}, ${cold.team_name} scored ${f(cold.rounds[i])}, and ${HOST.first} saw all of it.`
  return { title: title.slice(0, 90), summary: summary.slice(0, 300), body }
}

export const ordinal = (n: number) => {
  const t = n % 100,
    s = t > 10 && t < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${s}`
}
