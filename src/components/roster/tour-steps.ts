/**
 * What Blitz teaches, in order, and every word he says. Rules and numbers come from the season
 * settings, so the tour can't disagree with them. Voice: .claude/skills/overtime-recap/references/voice.md
 */
import { HOST } from '@/content/host'
import { checkRoster, openSlot, type Pick } from '@/lib/roster/validate'
import type { TourPlan } from '@/lib/roster/tour-plan'
import { MAX_PER_TEAM, PLAYOFF_TEAM_COUNT, ROSTER_SIZE, type Position } from '@/lib/season/config'
import type { BuilderPlayer, BuilderTeam } from './roster-builder'

/** Everything on the builder that a step can set or wait for. */
export interface BuilderUi {
  picks: Pick[]
  position: Position | 'ALL'
  team: string | null
  query: string
  needOnly: boolean
  view: 'players' | 'roster'
  checking: boolean
}
export const FRESH: BuilderUi = {
  picks: [],
  position: 'ALL',
  team: null,
  query: '',
  needOnly: false,
  view: 'players',
  checking: false,
}
/** What a step knows about the page: the builder as it stands, and the roster Blitz filled in. */
export interface TourContext {
  ui: BuilderUi
  pool: BuilderPlayer[]
  players: Map<string, BuilderPlayer>
  teams: BuilderTeam[]
  plan: TourPlan | null
  /** In a real league, where the button submits and nothing from the tour may be saved. */ live: boolean
  nick: (team: string | null | undefined) => string
}
export interface TourStep {
  id: string
  /** The `data-tour` names to light up. None puts Blitz in the middle of the page. */
  at?: string[]
  say: (c: TourContext) => string
  /** What the visitor has to do. Without one, the lit part of the page can't be touched. */
  task?: (c: TourContext) => string
  done?: (ui: BuilderUi, entry: BuilderUi, c: TourContext) => boolean
  /** Does the task for anyone who uses the arrow instead. */
  auto?: (c: TourContext) => Partial<BuilderUi>
  /** Sets the page up for this step. */
  enter?: (c: TourContext) => Partial<BuilderUi>
  /** Blitz's reaction once it's done, said at the top of the next step. `who` was just added or removed. */
  cheer?: (c: TourContext, who: BuilderPlayer | null) => string
  add?: boolean
  /** Which players can be removed. */
  remove?: (p: BuilderPlayer, c: TourContext) => boolean
  /** When they try something else. */
  refuse?: (c: TourContext, who: BuilderPlayer | null) => string
}

const LABEL: Record<Position, string> = {
  QB: 'quarterbacks',
  RB: 'running backs',
  WR: 'receivers',
  TE: 'tight ends',
  K: 'kickers',
  DEF: 'defenses',
}
const best = (c: TourContext, ok: (p: BuilderPlayer) => boolean) =>
  c.pool
    .filter((p) => !c.ui.picks.some((x) => x.player_id === p.player_id) && openSlot(p.position, c.ui.picks) && ok(p))
    .sort((a, b) => b.season_points - a.season_points)[0]
const plus = (c: TourContext, p: BuilderPlayer | undefined) => {
  const slot = p && openSlot(p.position, c.ui.picks)
  return slot ? [...c.ui.picks, { slot, player_id: p.player_id }] : c.ui.picks
}
const grew = (ui: BuilderUi, entry: BuilderUi) => ui.picks.length > entry.picks.length
const check = (c: TourContext, ui = c.ui) => checkRoster(ui.picks, c.players, c.teams)
const openAt = (c: TourContext): Position | 'ALL' => check(c).positions.find((p) => p.count < p.need)?.position ?? 'ALL'
const players = { view: 'players', query: '', needOnly: false, checking: false } as const

export const STEPS: TourStep[] = [
  {
    id: 'welcome',
    say: () =>
      `I’m ${HOST.name}, and I’m here to teach you how to build a roster. They picked me for my experience and my hair. Mostly the hair. Give me two minutes.`,
    enter: () => FRESH,
  },
  {
    id: 'teams',
    at: ['teams'],
    say: () =>
      `Here’s the whole game. You need at least one player from all ${PLAYOFF_TEAM_COUNT} playoff teams, and never more than ${MAX_PER_TEAM} from any of them. This board keeps count, so you and I don’t have to.`,
    enter: () => FRESH,
  },
  {
    id: 'filter',
    at: ['team-filter'],
    say: () =>
      'Every great roster starts with a gut feeling and no research whatsoever. So let’s start with a team you like.',
    task: () => 'Tap any team in this row.',
    done: (ui) => ui.team !== null,
    auto: (c) => ({ team: c.teams[0].team }),
    enter: () => FRESH,
    cheer: (c) => `The ${c.nick(c.ui.team)}! I’d have kept that to myself, but okay.`,
  },
  {
    id: 'add',
    at: ['list'],
    say: (c) =>
      `Here’s everybody on the ${c.nick(c.ui.team)}, best first. The points are what they scored in the regular season under our rules.`,
    task: () => 'Tap the + next to any player.',
    done: grew,
    add: true,
    auto: (c) => ({
      picks: plus(
        c,
        best(c, (p) => p.team === c.ui.team),
      ),
    }),
    enter: () => ({ position: 'ALL', ...players }),
    cheer: (_, who) => `${who?.full_name ?? 'That one'}! I had that exact name written down somewhere.`,
    refuse: () => 'Hey, no take-backs yet. We’ll fire somebody later, I promise.',
  },
  {
    id: 'search',
    at: ['search', 'list'],
    say: () =>
      'If you already know who you want, skip the scrolling and look them up by name. I look myself up twice a day.',
    task: () => 'Search for a player, then tap the +.',
    done: grew,
    add: true,
    auto: (c) => {
      const taken = c.players.get(c.ui.picks[0]?.player_id)
      return {
        picks: plus(
          c,
          best(c, (p) => p.team !== taken?.team && p.position !== taken?.position),
        ),
      }
    },
    enter: () => ({ position: 'ALL', team: null, ...players }),
    cheer: (_, who) => `Welcome aboard, ${who?.full_name ?? 'whoever you are'}.`,
    refuse: () => 'Hey, no take-backs yet. We’ll fire somebody later, I promise.',
  },
  {
    id: 'spot',
    at: ['roster'],
    say: () =>
      `This is your roster. All ${ROSTER_SIZE} spots have to be filled, kickers included, because kickers have feelings. Every empty spot is also a shortcut.`,
    task: () => 'Tap any empty spot.',
    done: (ui) => ui.view === 'players',
    auto: () => ({ position: 'WR', team: null, view: 'players' }),
    enter: () => ({ ...players, view: 'roster', position: 'ALL', team: null }),
    refuse: () => 'Easy! You just hired them. Tap one of the empty spots instead.',
  },
  {
    id: 'shortcut',
    at: ['positions', 'list'],
    say: (c) =>
      `And there are your ${c.ui.position === 'ALL' ? 'players' : LABEL[c.ui.position]}. You’d do that until every spot is full, but I’m due in makeup. Hit the arrow and I’ll fill in the rest.`,
    enter: () => players,
  },
  {
    id: 'fill',
    at: ['roster'],
    say: (c) =>
      `BOOM! ${ROSTER_SIZE - 1} players, and I didn’t even wrinkle the jacket. That leaves one open spot, and you still have nobody from the ${c.nick(c.plan?.missing)}.`,
    enter: (c) => ({ ...FRESH, view: 'roster', picks: c.plan?.picks ?? c.ui.picks }),
  },
  {
    id: 'mistake',
    at: ['list'],
    say: (c) =>
      `Now let’s get it wrong on purpose. You already have ${MAX_PER_TEAM} ${c.nick(c.plan?.crowd)}, so one more is against the rules. I’ve built a whole career on this.`,
    task: (c) => `Add one more player from the ${c.nick(c.plan?.crowd)}.`,
    done: grew,
    add: true,
    auto: (c) => ({
      picks: plus(
        c,
        best(c, (p) => p.team === c.plan?.crowd),
      ),
    }),
    enter: (c) => ({ ...players, team: c.plan?.crowd ?? null, position: c.plan?.position ?? 'ALL' }),
    cheer: () => 'Oh, that’s hideous. Perfect.',
    refuse: () => 'Not yet! We’re adding a problem, not fixing one.',
  },
  {
    id: 'red',
    at: ['teams'],
    say: (c) =>
      `See the red box? That’s too many ${c.nick(c.plan?.crowd)}. Meanwhile the ${c.nick(c.plan?.missing)} are sitting at zero, same as my Emmys.`,
    enter: () => ({ ...players, team: null, position: 'ALL' }),
  },
  {
    id: 'check',
    at: ['check-button'],
    say: () => 'Any time you can’t tell what’s wrong, hit this button. No judgment. Well, a little judgment.',
    task: (c) => `Tap Check My ${c.live ? 'Roster' : 'Score'}.`,
    done: (ui) => ui.checking,
    auto: () => ({ checking: true }),
    enter: () => ({ checking: false }),
  },
  {
    id: 'todo',
    at: ['check'],
    say: (c) =>
      `There’s your to-do list. Somebody from the ${c.nick(c.plan?.crowd)} goes, and somebody from the ${c.nick(c.plan?.missing)} comes in. My agent sends me one of these every January.`,
    task: () => 'Tap Keep Building to go fix it.',
    done: (ui) => !ui.checking,
    auto: () => ({ checking: false }),
    enter: () => ({ checking: true }),
  },
  {
    id: 'remove',
    at: ['roster'],
    say: (c) =>
      `The ${c.nick(c.plan?.crowd)} are the ones in red, and one of them has to go. Make it quick, and don’t look them in the eye.`,
    task: (c) => `Tap the X next to any ${c.nick(c.plan?.crowd)} player.`,
    done: (ui, _, c) => check(c, ui).teams.every((t) => t.state !== 'over'),
    remove: (p, c) => p.team === c.plan?.crowd,
    auto: (c) => ({ picks: c.ui.picks.slice(0, -1) }),
    enter: () => ({ ...players, view: 'roster', team: null, position: 'ALL' }),
    cheer: (_, who) => `${who?.full_name ?? 'Buddy'}, we thank you for your service.`,
    refuse: (c, who) =>
      who
        ? `Whoa, not ${who.full_name}! It has to be one of the ${c.nick(c.plan?.crowd)}, in red.`
        : 'Whoa, just the one! Don’t burn the building down.',
  },
  {
    id: 'need',
    at: ['need'],
    say: (c) =>
      `Now for the ${c.nick(c.plan?.missing)}. This little box hides every team you’ve already covered. It’s the smartest thing on this page, and I’m on this page.`,
    task: () => 'Check “Only teams I still need.”',
    done: (ui) => ui.needOnly,
    auto: () => ({ needOnly: true }),
    enter: (c) => ({ ...players, team: null, position: openAt(c) }),
  },
  {
    id: 'cover',
    at: ['list'],
    say: (c) =>
      `Nothing left but ${c.nick(c.plan?.missing)}. I set the position to ${c.ui.position} for you, since that’s your open spot. You don’t have to thank me, but people do.`,
    task: (c) => `Add any player from the ${c.nick(c.plan?.missing)}.`,
    done: (ui, _, c) => check(c, ui).valid,
    add: true,
    auto: (c) => ({
      picks: plus(
        c,
        best(c, (p) => p.team === c.plan?.missing),
      ),
    }),
    enter: (c) => ({ ...players, team: null, position: openAt(c), needOnly: true }),
    cheer: () => 'TOUCHDOWN, SPORTSFANS!',
  },
  {
    id: 'ready',
    at: ['bar'],
    say: (c) =>
      c.live
        ? '“Ready to submit” is what you want to see. A roster you never submit scores nothing, and nobody wants that phone call. This one’s only practice, so go ahead and tap it. Nothing gets sent.'
        : '“Ready to submit” is what you want to see. In your real league, this is where you send your roster in. This one’s only practice, so you’ll get your score instead.',
    task: (c) => (c.live ? 'Tap Submit Roster.' : 'Tap Check My Score one more time.'),
    done: (ui) => ui.checking,
    auto: () => ({ checking: true }),
    enter: () => ({ ...players, team: null, position: 'ALL' }),
  },
  {
    id: 'finish',
    at: ['check'],
    say: (c) =>
      `That roster is legal, and I’m taking full credit. Fill every spot, cover every team, never more than ${MAX_PER_TEAM} from one. Now go build your own${c.live ? ', and don’t forget to submit it' : ''}. I’ll be in my trailer.`,
    enter: () => ({ checking: true }),
  },
]
