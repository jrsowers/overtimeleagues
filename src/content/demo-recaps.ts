/**
 * Blitz's recaps for the demo league. The teams and managers are invented; every
 * player score and result is real, from the 2025 postseason as stored in the
 * database (npm run recap:gather -- demo <round>).
 */
import type { Draft } from '@/lib/recap/written'

const p = (text: string) => ({ type: 'paragraph' as const, text }),
  h = (text: string) => ({ type: 'heading' as const, text }),
  list = (...items: string[]) => ({ type: 'list' as const, items })

export const DEMO_RECAPS: Draft[] = [
  {
    title: 'Your first-place team has no quarterbacks left',
    summary:
      'Sam is winning a league with nobody to throw the ball, Casey got 14 points out of two quarterbacks, and Parker has built a monument to missing.',
    body: [
      p(
        'What’s up, Sportsfans?! Blitz Kensington here, live from the big desk, in a suit that cost more than your entry fee and fits better than your roster. Wild Card weekend is in the books, and I have *notes*.',
      ),
      p(
        'Let’s review what you were asked to do. You could pick from **every playoff team in football.** No draft. No waivers. Nobody sniping your guy one pick ahead of you. It was an open bar, and five of you walked up, looked the bartender dead in the eye, and ordered a Rico Dowdle.',
      ),
      p(
        'He scored 2.0. Five of you! That’s enough for a support group. That’s enough for a *softball team* if you can talk a few more people into being wrong.',
      ),
      h('Around the league'),
      { type: 'scores' },
      p(
        'The Bears outlasted the Packers, the Rams got out of Carolina by three, and the Chargers scored **three points.** Total. An entire professional offense, with coaches and a plane and everything. Four of you had their kicker, which is like working the coat check at a nude beach.',
      ),
      p(
        'Pittsburgh put up six, at home, in the playoffs. I’ve left bigger tips than that, and there are restaurants with my picture up.',
      ),
      h('First place has a small problem'),
      { type: 'standings' },
      p(
        '**Victory Formation** leads the league with 188.1, and I have to hand it to Sam, mostly because somebody needs to hand Sam a quarterback. Jordan Love went off for 30.0 and was on exactly *one* roster in this league. Genius! Visionary! Then the Packers lost.',
      ),
      p(
        'Sam’s other quarterback is Justin Herbert, whose team, you may recall, scored three. So your leader heads into the next round with absolutely nobody under center. That’s leading the Indy 500 and watching your own steering wheel roll past you on the left.',
      ),
      p(
        'Right behind, 3.3 points back, are **The Long Snappers**, powered by Parker Washington and Woody Marks. Reese, those aren’t football players. Those are the two guys who sold me a timeshare. They combined for 37.6, and nobody else in the league had either one.',
      ),
      p(
        'Before Reese orders the parade, though: that same roster got a big fat **zero** from Tucker Kraft. So did Quinn’s. You would both have done better starting the macaroni.',
      ),
      { type: 'quote', text: 'You would both have done better starting the macaroni.' },
      h('Casey, come sit by the desk'),
      p(
        'Fourteen teams in the playoffs. Fourteen starting quarterbacks to choose from. **The Two-Minute Warnings** took a good long look and came home with Aaron Rodgers and Jalen Hurts, who combined for 14.0 points and then both lost.',
      ),
      p(
        'Rodgers had 1.84 of those. *One point eight four!* That’s a grade point average, Casey. That’s the kind your parents get a phone call about.',
      ),
      h('Wide Right: a love story'),
      p(
        'And then, 75 points behind the leader and 26 behind the *next worst team*, we find **Wide Right.** Parker named a team after the most famous miss in playoff history and then, out of respect, built the whole roster to match. I’d like to read you four names.',
      ),
      list('**Nico Collins:** 3.6', '**Stefon Diggs:** 2.6', '**Jakobi Meyers:** 1.7', '**George Kittle:** 1.1'),
      p(
        'That’s four professional pass catchers and **nine points.** Cairo Santos had 13.0 this weekend. Cairo Santos is a *kicker*. Parker sent out four grown men with eight hands between them, and they lost to a foot.',
      ),
      h('A personal matter'),
      p(
        'There is a team in this league called **Blitz Happens.** No relation. I wasn’t asked, I wasn’t paid, and after A.J. Brown brought back 4.0 points I’d like my name returned to me in its original condition. Jamie, you’re in *sixth*. Win or lose, but don’t you dare make me mediocre.',
      ),
      h('Who’s still standing'),
      p(
        'Every one of you has nine or ten players left, so nobody is dead yet, only embarrassed. Nine of you are holding Jaxon Smith-Njigba, who spent the weekend on a bye with his feet up, not thinking about you at all.',
      ),
      {
        type: 'call',
        pick: 'Victory Formation',
        text: '**Victory Formation** is still in first after the Divisional Round. Who needs a quarterback? Not Sam! I have never been so sure of anything, and I once proposed to a weather girl in the middle of the seven-day forecast.',
      },
    ],
  },
  {
    title: 'Two of you own a defense that scored negative points',
    summary:
      'Riley kicks the door in, Sam finds out what quarterbacks are for, and the Wild Card Bandits get robbed in broad daylight.',
    body: [
      p(
        'What’s up, Sportsfans?! Before we begin, my producers have asked me to read a statement. Last week I guaranteed you that **Victory Formation** would still be in first place. Victory Formation is in *fourth*. I took a long, honest look in the mirror, which I enjoyed, and concluded that this is Sam’s fault.',
      ),
      p(
        'Here’s a little something for the coaches at home: when you play a playoff round with **no quarterbacks**, it goes badly! Sam scored 82.7, third worst in the league, and went from the penthouse to the parking garage in one weekend. I’ve had spray tans hold a lead longer than that.',
      ),
      h('Around the league'),
      { type: 'scores' },
      p(
        '*Two* overtimes! Denver outlasted Buffalo 33-30, the Rams survived Chicago by three, and I screamed so hard I lost a veneer. It’s somewhere under the desk. If you find it, it’s insured.',
      ),
      p(
        'And then there was Seattle 41, San Francisco 6, which stopped being a football game early and became something you file a claim about. **Eight of you** had Christian McCaffrey in that one. You got 9.9 points and a lovely long look at the Seattle offense.',
      ),
      h('There’s a new face in the penthouse'),
      { type: 'standings' },
      p('**Sudden Death** is your new leader. Riley dropped 125.4, the best score of the week, and here’s who did it:'),
      list(
        '**Kyren Williams, 25.7.** The best player of the entire round.',
        '**Bo Nix, 24.1.** On one roster in this whole league. Riley’s. The rest of you had fourteen quarterbacks to pick from and never even slowed the car down.',
        '**The Broncos defense, 16.0.** Gave up 30 points and still got paid, which is also how my last contract worked.',
      ),
      p(
        'Meanwhile, 14.6 back in second, sits **Hail Mary Poppins.** Quinn hasn’t said a word. Quinn has six players left. I don’t care for it. That’s how the *movie* starts.',
      ),
      p(
        'And a moment of silence for the five teams who rode Josh Allen. He handed you 21.9 points on his way out the door forever, which is like getting a fruit basket from the man repossessing your car.',
      ),
      h('The soup of the day'),
      {
        type: 'stat',
        label: 'Nobody else saw it',
        value: 'Seattle Seahawks D/ST, 24.0 points',
        note: 'One roster. Morgan, of Goal Line Stand, walked into a steakhouse full of superstars, sat down, ordered the soup, and the soup outscored Josh Allen.',
      },
      h('The Bandits get robbed'),
      p(
        'Now for the other end of the defense aisle. **Pick Six Pack** and **Wild Card Bandits** both had the 49ers defense, which finished with **negative two points.** Negative! You’d have done better with an empty chair. The chair gives up nothing, and you can *sit* in it.',
      ),
      p(
        'Drew got away with it, because Pick Six Pack still scored 112.8. Taylor did not. The Bandits put up 62.8, and two quarterbacks had 38.2 of that. Here’s what some of the rest of the gang brought back from the job:',
      ),
      list('**Hunter Henry:** 1.0', '**AJ Barner:** 0.2', '**The 49ers defense:** minus 2.0'),
      p(
        'Add those up and Taylor *owes* the league points. Ninth place to dead last in a weekend. A bandit is supposed to take things from other people, Taylor. You broke into the bank and made a deposit.',
      ),
      { type: 'quote', text: 'You broke into the bank and made a deposit.' },
      h('Other business'),
      p(
        'This means, and I need everybody holding on to something, that **Wide Right is not in last place.** Parker scored 101.1 and climbed all the way to *tenth*. Tenth! Take a picture! Take it quickly, because I’ve seen who’s left on that roster.',
      ),
      p(
        'And my attorneys would like it noted that **Blitz Happens** fell from sixth to ninth. Jamie, I asked nicely. Change the name or change the tight ends.',
      ),
      h('Who’s still standing'),
      p(
        'Sudden Death, Hail Mary Poppins and Pick Six Pack have six players left apiece, the most in the league. Six other teams are down to four, and that’s a carpool.',
      ),
      {
        type: 'call',
        pick: 'Sudden Death',
        text: '**Sudden Death** holds the lead through the Conference Round. I know what I said last week. That was the old Blitz. The old Blitz hadn’t had his roots done.',
      },
    ],
  },
  {
    title: 'Hail Mary Poppins lands on the roof and ruins Riley’s life',
    summary:
      'One team scored 100. One team scored 28. And one poor soul has to spend the Super Bowl praying to Hunter Henry.',
    body: [
      p(
        'What’s up, Sportsfans?! I’d like to open with a correction, a retraction and a small glass of sherry. I said Sudden Death would hold the lead. Sudden Death did *not* hold the lead. That’s two guarantees and two funerals. My endorsement is now legally considered a threat, and you should all be paying me to pick somebody else.',
      ),
      p(
        'There were only two games this weekend, and **Hail Mary Poppins** scored 100.3 anyway. Nobody else reached 80. Quinn came drifting in over the rooftops with an umbrella and a carpet bag, and you all stood there waving, right up until the bag opened and Puka Nacua climbed out of it.',
      ),
      h('Around the league'),
      { type: 'scores' },
      p(
        'Seattle 31, Los Angeles 27: touchdowns, drama, beautiful people running very fast. New England 10, Denver 7: **a hostage situation with a halftime show.** I’ve seen more scoring at a church picnic, and I was asked to leave that church picnic.',
      ),
      h('What was in the bag'),
      { type: 'standings' },
      p('Here’s what Quinn pulled out of there, one after another, like scarves:'),
      list(
        '**Puka Nacua:** 27.4',
        '**Jaxon Smith-Njigba:** 26.3',
        '**Drake Maye:** 15.9',
        '**The Patriots defense:** 14.0',
        '**The Broncos defense:** 9.0',
      ),
      p(
        'Look at those last two again. Quinn had *both defenses* in the 10-7 game. Who looks at the ugliest rock fight of the month and thinks, “I’ll take each side of that, please”? That’s how a Bond villain plays fantasy football.',
      ),
      p(
        'And spare a thought for Riley, who did nothing wrong, which is the cruelest way to lose. Sudden Death scored 78.0, **second best in the league**, and got evicted anyway. Riley cleaned the whole house and came outside to find the locks changed.',
      ),
      { type: 'quote', text: 'Riley cleaned the whole house and came outside to find the locks changed.' },
      h('Jordan goes to the buffet'),
      p(
        '**Fourth and Forever scored 28.4 points.** That’s the lowest score anybody has posted in these playoffs, in any round. The name was supposed to be a joke, Jordan. It was never supposed to be the weather report.',
      ),
      p(
        'How does a person do that? Nine teams had Smith-Njigba. Seven had Nacua. Between them, those two scored 53.7. Every single team in this league had at least one of them, *except one.*',
      ),
      p(
        'Jordan walked the entire buffet. Past the prime rib. Past the lobster. Past a man in a tall white hat *begging* somebody to try the lobster. Then Jordan sat down with a plate of TreVeyon Henderson, who scored **half a point.** Half! They had to cut it up to serve it.',
      ),
      h('Other business'),
      p(
        '**Blitz Happens** put up 32.7, and Smith-Njigba had 26.3 of it. Everybody else on that roster got together, pooled their money, and came up with 6.4. Jamie, I’ve talked to the network. I’m going to go by Gary.',
      ),
      p(
        'Also, **Wide Right** is back in last place. I told you all to take a picture. Parker’s vacation in tenth lasted exactly one week and ended like most vacations do, with everybody quiet in the car.',
      ),
      h('What the Super Bowl comes down to'),
      p('Put the kids to bed, because Blitz is about to do *math*.'),
      list(
        '**Quinn leads Riley by 7.8.**',
        '**They both have Smith-Njigba,** so he cancels out.',
        '**Quinn also has** Drake Maye and the Patriots defense.',
        '**Riley also has** Hunter Henry, who has scored 3.2 points in the last two rounds *combined.*',
      ),
      p(
        'So here’s the path, Riley. You need Hunter Henry to outscore his own quarterback and his own defense, at the same time, with eight points to spare. I believe in miracles. I own a signed photo of one. I just wouldn’t put a deposit down on the hall.',
      ),
      {
        type: 'call',
        pick: 'Hail Mary Poppins',
        text: '**Hail Mary Poppins** wins the whole thing. Quinn, I am so, so sorry. I had to pick somebody.',
      },
    ],
  },
  {
    title: 'Quinn wins it all, and you have to be nice about it',
    summary:
      'A champion gets crowned, a defense beats a superstar, and one team falls down three flights of stairs in a single evening.',
    body: [
      p(
        'What’s up, Sportsfans?! Dim the lights. Cue the strings. **Hail Mary Poppins** is your champion with 413.5 points, and I would like it entered into the permanent record that *Blitz Kensington called it.* One for three! In this business, that’s a plaque and a cologne deal.',
      ),
      h('The big one'),
      { type: 'scores' },
      p(
        'Jaxon Smith-Njigba, the pride of **nine different rosters** in this league, strode out onto the biggest stage in sports and gave you 4.7 points. Nine of you groaned at the exact same moment. Somewhere, a seismologist spilled a coffee.',
      ),
      h('The final standings'),
      { type: 'standings' },
      p(
        'Quinn was fourth after one round, then second, then first, and then simply declined to leave. No panic. No trash talk. Not one usable quote. As a journalist, I found it a nightmare. As a title run, it was *practically perfect*, and I have been sitting on that line for a month.',
      ),
      p(
        'Riley finishes second, 21.7 points short. We said it would take the game of a lifetime from Hunter Henry. He had 4.6, which is the game of a *Tuesday*. And let’s be honest, Sudden Death is a terrific team name right up until somebody at dinner asks how it went.',
      ),
      h('The soup wins again'),
      p(
        'This is my favorite thing that happened all month. **Goal Line Stand** never had Smith-Njigba. Morgan had the Seattle *defense*, the only team in the league that did. Over the last three rounds:',
      ),
      list('**The superstar nine of you picked:** 40.4 points', '**The bowl of soup Morgan ordered:** 52.0 points'),
      p(
        'The soup had 23.0 in the Super Bowl alone, and Morgan jumped from sixth to **third** on the final night, stepping over Sam, Drew and Reese like they were luggage.',
      ),
      h('Reese, I need you to be brave'),
      p(
        '**The Long Snappers** were in third place going into the Super Bowl. They scored **5.7 points** and woke up in sixth. I’ve seen people go down an actual flight of stairs with more resistance. They at least grab for the railing.',
      ),
      { type: 'quote', text: 'They at least grab for the railing.' },
      h('The end-of-season awards'),
      p('Nobody asked for these. I had them engraved anyway.'),
      list(
        '**The Empty Pocket Award:** Sam. Led the league after one round, lost both quarterbacks that same weekend, and still finished fourth, which is honestly a little insulting to quarterbacks.',
        '**The Golden Tray:** Jordan, who went to a buffet with Nacua and Smith-Njigba on it and came home hungry.',
        '**The Standing Ovation in an Empty Theater:** Taylor and Casey, who got 13.4 points from AJ Barner in the Super Bowl, long after it could have helped either of them.',
        '**The Cease and Desist:** Jamie. Blitz Happens finished *eleventh*. My name has been through two networks, three divorces and a line of frozen entrées, and this is the worst thing that’s ever been done to it.',
      ),
      h('And finally, Parker'),
      p(
        'Sweet Parker. **Wide Right** finishes dead last, 145 points behind the champion. Twelfth on the first weekend, twelfth on the last, with one gorgeous week in tenth that we’ll always have.',
      ),
      p(
        'A lesser anchor would let it go. I am going to remind everybody that Parker sat down, with all the team names in the world available, and typed *Wide Right*. You can’t say there wasn’t a sign. **Parker made the sign.**',
      ),
      p(
        'That’s our season, Sportsfans. Congratulations to Quinn, condolences to everybody else, and a reminder that next year you can once again pick absolutely anyone you want. You won’t have an excuse then, either. Good night, and good hair.',
      ),
    ],
  },
]
