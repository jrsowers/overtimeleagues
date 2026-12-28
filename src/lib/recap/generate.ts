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
import { literal } from './rich'

export interface RecapContext {
  /** Games through this round. */ games: GameRow[]
  /** Team code to nickname, e.g. GB to Packers. */ nicknames: Map<string, string>
  /** Keeps one league's wording stable from run to run. */ seed: string
  /** Who Blitz said would lead by now, from the last recap. */ lastCall?: string | null
}

const f = (n: number) => n.toFixed(1)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
/** Counts whole characters, because half an emoji is text the database refuses. */
const cut = (s: string, max: number) => [...s].slice(0, max).join('')
const list = (a: string[]) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)
const Word = (n: number) =>
  ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][n] ??
  String(n)
/** "2nd" in a sentence, but "first" at the top. */
const place = (n: number) => (n === 1 ? 'first' : ordinal(n))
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
  // Titles are plain text, so they use the real name. Everything else goes through literal().
  const real = board.filter((r) => r.roster.length)
  if (!real.length) return null
  const rows = real.map((r) => ({ ...r, team_name: literal(r.team_name), manager_name: literal(r.manager_name) })),
    say = picker(ctx.seed, round),
    i = round - 1,
    final = round === 4,
    nameOf = new Map(rows.map((r) => [r.id, r.manager_name.split(/\s+/)[0]])),
    /** First names, unless two people in the league share one. */
    who = (r: BoardRow) => {
      const n = nameOf.get(r.id)!
      return [...nameOf.values()].filter((x) => x === n).length > 1 ? r.manager_name : n
    },
    T = (r: BoardRow) => `**${r.team_name}**`,
    body: RecapBlock[] = []
  const byWeek = [...rows].sort((a, b) => b.rounds[i] - a.rounds[i]),
    hot = byWeek[0],
    cold = byWeek.at(-1)!,
    solo = rows.length === 1,
    leaders = rows.filter((r) => r.rank === 1),
    leader = leaders[0],
    second = rows.find((r) => r.rank > 1),
    last = rows.at(-1)!,
    lead = second ? leader.total - second.total : 0,
    tied = leaders.length > 1,
    out = eliminations(ctx.games),
    noQb = (r: BoardRow) => r.roster.filter((x) => x.position === 'QB').every((x) => out.has(x.team))

  const pool = popularity(rows).map((x) => ({
      ...x,
      name: literal(x.name),
      pts: rows.flatMap((r) => r.roster).find((y) => y.player_id === x.player_id)!.rounds[i],
    })),
    did = pool.filter((x) => x.pts !== null) as ((typeof pool)[number] & { pts: number })[],
    owners = (id: string) => rows.filter((r) => r.roster.some((x) => x.player_id === id)),
    skill = (x: { position: string }) => x.position !== 'DEF' && x.position !== 'K',
    best = [...did].sort((a, b) => b.pts - a.pts || a.count - b.count)[0],
    kicker = did.filter((x) => x.position === 'K').sort((a, b) => b.pts - a.pts)[0],
    bust = did.filter((x) => x.share >= 0.25 && skill(x)).sort((a, b) => a.pts - b.pts || b.count - a.count)[0],
    minus = did.filter((x) => x.pts < 0).sort((a, b) => a.pts - b.pts)[0],
    line = (x: { name: string; pts: number }) => `**${x.name}:** ${f(x.pts)}`,
    week = (r: BoardRow) =>
      r.roster.flatMap((x) =>
        x.rounds[i] === null ? [] : [{ name: literal(x.name), position: x.position, pts: x.rounds[i]! }],
      )

  // ---- Opening
  const opener = final
    ? tied
      ? `The confetti is down, and we have a *tie*. ${list(leaders.map(T))} finished level on every tiebreaker we own, at ${f(leader.total)} points, so they share the title and, I assume, alternate weekends with the trophy.`
      : say('champ', [
          `Dim the lights. Cue the strings. ${T(leader)} is your champion with **${f(leader.total)} points**, and ${who(leader)} is about to become the hardest person to have dinner with in the continental United States.`,
          `It’s over, it’s official, and it’s going to be *unbearable*. ${T(leader)} wins the whole thing with **${f(leader.total)} points.** ${who(leader)} is a champion. The rest of you are witnesses.`,
        ])
    : solo
      ? `${T(hot)} scored ${f(hot.rounds[i])} this week in a league of one. First place! Last place! What a ride!`
      : say('open', [
          `${HOST.name} here, live from the big desk, in a suit that cost more than your entry fee and fits better than your roster. ${T(hot)} dropped **${f(hot.rounds[i])}** on this league like a piano out of a fourth-floor window. ${T(cold)} scored **${f(cold.rounds[i])}** and was standing directly underneath, looking up, waving.`,
          `You could have picked anybody. I want that on the record before we start. *Anybody.* ${T(hot)} did that and scored **${f(hot.rounds[i])}.** ${T(cold)} did that and scored **${f(cold.rounds[i])}.** Same menu, same kitchen, and one of you ate the candle.`,
          `My suit is pressed, my teeth are in, and somebody is about to have a very bad time reading this. ${T(hot)} went *rumbling, bumbling, stumbling* to **${f(hot.rounds[i])}** points, best in the building. ${T(cold)} skipped the rumbling, did plenty of the other two, and finished with **${f(cold.rounds[i])}.**`,
        ])
  body.push(p(`${HOST.greeting} ${opener}`))
  if (ctx.lastCall && !tied) {
    const called = literal(ctx.lastCall)
    body.push(
      p(
        called === leader.team_name
          ? say('hit', [
              `And let the record show that **your old pal ${HOST.first} called it.** I told you ${T(leader)} would be on top. I’ll be signing autographs by the shrimp, and I’ll be there a while, because nobody else is going to start the line.`,
              `You may recall that I picked ${T(leader)} right here last time. You may also recall laughing. Go ahead. I’ll wait. I’ve got the hair for it.`,
            ])
          : say('miss', [
              `Some housekeeping. Last time, I *guaranteed* you **${called}** in first place. That did not happen. I took a long, honest look in the mirror, which I enjoyed, and concluded that the fault lies with **${called}.**`,
              `I did say **${called}** would be leading by now. My endorsement is now legally considered a threat, and you should all be paying me to pick somebody else.`,
            ]),
      ),
    )
  }

  // ---- The real games, and who they cost
  const played = ctx.games.filter((g) => g.round === round && g.state === 'post' && g.home && g.away)
  if (played.length) {
    body.push(h(final ? 'The big one' : 'Around the league'), gamesBlock(ctx.games, round))
    const gone = [...out].filter(([, r]) => r === round).map(([team]) => team),
      toll = gone
        .map((team) => ({
          team: ctx.nicknames.get(team) ?? team,
          n: rows.reduce((t, r) => t + r.roster.filter((x) => x.team === team).length, 0),
        }))
        .sort((a, b) => b.n - a.n || a.team.localeCompare(b.team)),
      worst = toll[0],
      blowout = [...played].sort(
        (a, b) => Math.abs(b.home_score - b.away_score) - Math.abs(a.home_score - a.away_score),
      )[0],
      hi = Math.max(blowout.home_score, blowout.away_score),
      lo = Math.min(blowout.home_score, blowout.away_score),
      [won, lost] = (
        blowout.home_score > blowout.away_score ? [blowout.home!, blowout.away!] : [blowout.away!, blowout.home!]
      ).map((t) => ctx.nicknames.get(t) ?? t)
    if (!final && hi - lo >= 17)
      body.push(
        p(
          say('blowout', [
            `The ${won} beat the ${lost} **${hi}-${lo}**. That’s not a final score, that’s something you file a claim about.`,
            `The ${lost} lost **${hi}-${lo}**, and I’d like to thank them for coming. I’ve been thrown out of weddings with more of a fight.`,
          ]),
        ),
      )
    if (!final && worst?.n) {
      const total = toll.reduce((t, x) => t + x.n, 0)
      body.push(
        p(
          say('toll', [
            `The ${worst.team} going home hurt the most, and took **${plural(worst.n, 'roster spot')}** in this league along for the ride. Altogether, ${total} of your picks are finished for the year. Lower the flags. Not all the way. We’ll need them again next week.`,
            `A moment of silence for the **${plural(total, 'pick')}** in this league that just became spectators, ${worst.n} of them from the ${worst.team} alone. They’re on a golf course right now. You’re refreshing this page.`,
          ]),
        ),
      )
    }
  }

  // ---- Standings
  body.push(
    h(
      final
        ? 'The final standings'
        : tied || !second
          ? 'The big board'
          : noQb(leader)
            ? 'First place has a small problem'
            : say('board', ['The view from the penthouse', 'The big board', 'Somebody humble the leader']),
    ),
    standingsBlock(real, round),
  )
  if (final && !tied && second)
    body.push(
      p(
        leader.decidedBy
          ? `${T(leader)} and ${T(second)} finished **dead even**, and it took the tiebreaker to separate them. ${who(second)} lost a league on a *technicality*, and I would pay real money to have a microphone on for that car ride.`
          : say('runner', [
              `${T(second)} finished **${f(lead)} points short.** That’s one better pick. One! Out of sixteen! I bring it up only because ${who(second)} will be thinking about it in the shower until spring.`,
              `${T(second)} lost by **${f(lead)}**, and goes home with the traditional second-place prize, which is people saying “great season” in the voice they use for a kid who fell off the stage.`,
            ]),
      ),
    )
  else if (!final && second)
    body.push(
      p(
        tied
          ? `${list(leaders.map(T))} are tied for the lead at ${f(leader.total)}, so nobody is allowed to be smug yet. Put the smug *down.*`
          : lead < 10
            ? `${T(leader)} leads by **${f(lead)}.** That’s not a lead, that’s a rounding error in a nice jacket, and ${who(second)} is standing close enough to read the label.`
            : say('lead', [
                `${T(leader)} is out in front by **${f(lead)}**, and I’m sure ${who(leader)} has been *very* normal about it in the group chat.`,
                `${T(leader)} leads by **${f(lead)}.** Comfortable? Sure. So was I, right before they moved me to weekends.`,
              ]),
      ),
    )
  if (!final && !tied && second && noQb(leader))
    body.push(
      p(
        `Now here’s the delicious part. **Every quarterback on that roster has been eliminated.** ${who(leader)} is in first place with nobody to throw the ball. That’s leading the Indy 500 and watching your own steering wheel roll past you on the left.`,
      ),
    )
  const stars = week(hot)
    .sort((a, b) => b.pts - a.pts)
    .slice(0, 3)
  if (stars.length === 3 && !solo)
    body.push(
      p(
        hot.id === leader.id
          ? `${who(hot)} also had the best score of the week, because some people have to have *everything.* The culprits:`
          : `The best score of the week, though, belongs to ${T(hot)}, and these are the people ${who(hot)} should be sending flowers:`,
      ),
      { type: 'list', ordered: false, items: stars.map(line) },
    )

  // ---- Players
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
            ? `On *one* roster: ${own[0].team_name}. The rest of you walked right past and went to look at something shinier.`
            : `On ${own.length} of ${rows.length} rosters. The rest of you were presumably saving the spot for somebody worse, and you found him.`,
    })
    const gem = did.filter((x) => x.count === 1 && x.player_id !== best.player_id).sort((a, b) => b.pts - a.pts)[0]
    if (gem && gem.pts >= 8 && !solo)
      body.push({
        type: 'stat',
        label: 'Nobody else saw it',
        value: `${gem.name}, ${f(gem.pts)} points`,
        note: `Only ${owners(gem.player_id)[0].team_name} had the nerve. Genius and a lucky guess look identical from this desk.`,
      })
  }

  // ---- The hall of shame
  const shame: RecapBlock[] = []
  if (bust && bust.pts < 8 && bust.count > 1)
    shame.push({
      type: 'stat',
      label: 'Everybody’s bad idea',
      value: `${bust.name}, ${f(bust.pts)} points`,
      note: `${Word(bust.count)} teams looked at the entire playoff field and said, “*That* one.” That’s not a coincidence, that’s a support group.`,
    })
  if (minus) {
    const own = owners(minus.player_id)
    shame.push(
      p(
        `And a special citation for ${list(own.map(T))}, who had ${minus.name} and got **minus ${f(-minus.pts)} points** for it. *Negative!* An empty chair would have done better. The chair gives up nothing, and you can sit in it.`,
      ),
    )
  }
  if (cold.id !== hot.id) {
    const name = who(cold)
    shame.push(
      h(say('coldhead', [`${name}, come sit by the desk`, `${name}, put the phone down`, `Somebody check on ${name}`])),
      p(
        say('cold', [
          `${T(cold)} scored **${f(cold.rounds[i])}**, the worst number in the league. ${name} got to choose from the best teams in football, with no draft and nobody to fight over them, and *this* is what came home. I’ve seen better returns at a blackjack table, in a casino, on fire.`,
          `The low score belongs to ${T(cold)}, at **${f(cold.rounds[i])}.** ${name}, sweetheart. Every good player was available. All of them. *There was no line.*`,
          `${T(cold)} brought up the rear with **${f(cold.rounds[i])}.** I don’t want to say ${name} mailed it in, because mail usually arrives.`,
        ]),
      ),
    )
    const duds = week(cold)
        .filter(skill)
        .sort((a, b) => a.pts - b.pts)
        .slice(0, 3),
      sum = duds.reduce((t, x) => t + x.pts, 0)
    if (duds.length === 3 && sum < 24)
      shame.push(
        p(say('exhibit', ['I’d like to read a few names into the record:', 'Let’s go through the evidence together:'])),
        { type: 'list', ordered: false, items: duds.map(line) },
        p(
          kicker && kicker.pts > sum
            ? `That’s three players and **${f(sum)} points.** ${kicker.name} had ${f(kicker.pts)} this week, and ${kicker.name} is a *kicker.* ${name} sent out three grown men with six hands between them, and they lost to a foot.`
            : `Three players, **${f(sum)} points** altogether. You couldn’t do that on purpose. I’d honestly like to see you try.`,
        ),
      )
    const missed = did
      .filter((x) => x.share >= 0.4 && x.pts >= 18 && !cold.roster.some((y) => y.player_id === x.player_id))
      .sort((a, b) => b.pts - a.pts)[0]
    if (missed)
      shame.push(
        p(
          `Meanwhile, **${missed.name}** went for ${f(missed.pts)} and was on ${missed.count} rosters. Not that one! ${name} walked the entire buffet, past the prime rib, past the lobster, past a man in a tall white hat *begging* somebody to try the lobster, and sat down with a dinner roll.`,
        ),
      )
  }
  if (shame.length) body.push(...(shame[0].type === 'heading' ? [] : [h('The hall of shame')]), ...shame)

  // ---- Movement
  if (round > 1) {
    const moves = rows.filter((r) => r.previousRank !== null).map((r) => ({ r, d: r.previousRank! - r.rank })),
      up = [...moves].sort((a, b) => b.d - a.d)[0],
      down = [...moves].sort((a, b) => a.d - b.d)[0],
      bits = [
        up?.d > 0 &&
          say('up', [
            `${T(up.r)} jumped ${plural(up.d, 'spot')} to **${place(up.r.rank)}**, elbows out the whole way.`,
            `${T(up.r)} climbed ${plural(up.d, 'spot')} to **${place(up.r.rank)}** and did not say excuse me once.`,
          ]),
        down?.d < 0 &&
          say('down', [
            `${T(down.r)} fell ${plural(-down.d, 'spot')} to **${place(down.r.rank)}.** I’ve seen people go down an actual flight of stairs with more resistance. They at least *grab for the railing*.`,
            `${T(down.r)} dropped ${plural(-down.d, 'spot')} to **${place(down.r.rank)}.** I’ve had spray tans hold up better than that.`,
          ]),
      ].filter(Boolean) as string[]
    if (bits.length) body.push(h('Movers and fallers'), { type: 'list', ordered: false, items: bits })
  }

  if (!final) {
    // ---- What is left, and the call
    const max = Math.max(...rows.map((r) => r.remaining)),
      min = Math.min(...rows.map((r) => r.remaining)),
      most = rows.filter((r) => r.remaining === max),
      least = rows.filter((r) => r.remaining === min),
      group = (a: BoardRow[], one: string, many: string) =>
        a.length > 3 ? `${Word(a.length)} teams ${many}` : `${list(a.map(T))} ${a.length === 1 ? one : many}`
    body.push(
      h('Who’s still standing'),
      p(
        max === min
          ? `Every team has ${plural(max, 'player')} left. Nobody has an excuse, which has never stopped anybody in this league.`
          : `${group(most, 'has', 'have')} ${plural(max, 'player')} still alive, the most in the league. ${group(least, min > 5 ? 'has' : 'is down to', min > 5 ? 'have' : 'are down to')} **${min}**${min > 5 ? '. Nobody is dead yet, only embarrassed' : `, and at some point that stops being a roster and starts being a ${min > 2 ? 'carpool' : 'hostage situation'}`}.`,
      ),
    )
    const pick = hostPick(rows, round),
      next = `the ${roundName(round + 1)} Round`
    body.push({
      type: 'call',
      pick: real.find((r) => r.id === pick.id)!.team_name,
      text:
        round === 3
          ? `${T(pick)} wins the whole thing. ${who(pick)} has ${plural(pick.remaining, 'player')} left and the full weight of my endorsement, which I understand is a lot to carry. I’m so sorry. I had to pick somebody.`
          : pick.rank === 1
            ? `${T(pick)} is still in first place after ${next}. ${who(pick)} has the points and ${plural(pick.remaining, 'player')} left. Take it to the bank, and please don’t mention my name when you get there.`
            : `${T(pick)} takes over first place in ${next}. With ${plural(pick.remaining, 'player')} still alive, the math is on ${who(pick)}’s side, and so is the hair.`,
    })
  } else if (!solo) {
    body.push(
      h(`And finally, ${who(last)}`),
      p(
        say('bye', [
          `${T(last)} finishes **${place(last.rank)}**, ${f(leader.total - last.total)} points behind the champion. A lesser anchor would let it go. But you could pick *anyone*, ${who(last)}. Somebody had to hold up the rest of the list, and you did it with both hands.`,
          `${T(last)} finishes **${place(last.rank)}**, ${f(leader.total - last.total)} points off the pace. ${who(last)}, this league simply would not be the same *shape* without you. Every mountain needs a bottom.`,
        ]),
      ),
      p(
        `That’s our season, Sportsfans. Congratulations to ${list(leaders.map(who))}, condolences to everybody else, and a reminder that next year you can once again pick absolutely anyone you want. You won’t have an excuse then, either. Good night, and good hair.`,
      ),
    )
  }

  // The title is also the email's subject line, and the summary its preview.
  const of = (r: BoardRow) => real.find((x) => x.id === r.id)!.team_name
  /** Who did the most for a team, this week or all season. A person before a defense: they make better headlines. */
  const star = (r: BoardRow, points: (x: BoardRow['roster'][number]) => number) => {
    const by = [...r.roster].sort((a, b) => points(b) - points(a))
    return (by.find(skill) ?? by[0]).name
  }
  const title = final
    ? tied
      ? 'Two parades, one trophy, and a lot of arguing'
      : second
        ? `${star(leader, (x) => x.total)} carries ${who(leader)} to the title and crushes ${who(second)}’s dreams`
        : `${star(leader, (x) => x.total)} carries ${who(leader)} to the title, past absolutely nobody`
    : solo
      ? `${of(hot)} beats everybody, including ${of(hot)}`
      : !tied && noQb(leader)
        ? `${who(leader)} leads the league and has no quarterbacks left`
        : say(
            'title',
            [
              `carries ${who(hot)} to a big week and leaves ${who(cold)} in pieces`,
              `goes off for ${who(hot)}, and ${who(cold)} may never recover`,
              `makes ${who(hot)} look like a genius and ${who(cold)} look away`,
            ].map((t) => `${star(hot, (x) => x.rounds[i] ?? 0)} ${t}`),
          )
  const summary = final
    ? tied
      ? `${f(leader.total)} points apiece, a shared title, and ${HOST.first} has thoughts about everyone else.`
      : `${of(leader)} takes the title with ${f(leader.total)} points. ${HOST.first} has thoughts about ${solo ? 'the competition' : `everyone else, and ${who(last)} may want to sit down`}.`
    : solo
      ? `A clean sweep in a league of one, reviewed by ${HOST.first}.`
      : say('summary', [
          `${of(hot)} dropped a piano on this league, ${of(cold)} was standing under it, and ${HOST.first} saw the whole thing.`,
          `One team scored ${f(hot.rounds[i])}, one scored ${f(cold.rounds[i])}, and they were ordering off the same menu.`,
        ])
  return { title: cut(title, 90), summary: cut(summary, 300), body }
}

export const ordinal = (n: number) => {
  const t = n % 100,
    s = t > 10 && t < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${s}`
}
