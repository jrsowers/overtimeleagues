/**
 * Blitz's recaps for the demo league. The teams and managers are invented; every
 * player score and result is real, from the 2025 postseason as stored in the
 * database (npm run recap:gather -- demo <round>).
 */
import type { Draft } from '@/lib/recap/written'

export const DEMO_RECAPS: Draft[] = [
  {
    title: 'Victory Formation kneels on the league’s neck',
    summary:
      'Sam leads, Parker had sixteen chances to pick a good player, and the Two-Minute Warnings are out of quarterbacks in January.',
    body: [
      {
        type: 'paragraph',
        text: 'What’s up, Sportsfans?! Blitz Kensington here, fresh suit, fresh blowout, ready to walk you through Wild Card weekend. Twelve of you got to choose any sixteen players in the entire playoff field. No draft, no waivers, nobody sniping your guy one pick ahead of you. It was an open bar, and some of you ordered milk.',
      },
      { type: 'heading', text: 'Around the league' },
      { type: 'scores' },
      {
        type: 'paragraph',
        text: 'The Bears outlasted the Packers 31-27, and the Rams got out of Carolina by three. The Steelers, meanwhile, scored six points at home. Six! I’ve left bigger tips than that, and I’m a notoriously bad tipper.',
      },
      { type: 'heading', text: 'The big board' },
      { type: 'standings' },
      {
        type: 'paragraph',
        text: 'Victory Formation rumbled to 188.1, and Sam got there the rude way. Jordan Love threw for 30.0 fantasy points and exactly one of you had him. The rest of you had your reasons, and I’m sure they were gorgeous.',
      },
      {
        type: 'paragraph',
        text: 'But stay with me, because this is where it gets delicious. Love and the Packers lost. So did Sam’s other quarterback, Justin Herbert. First place in this league currently belongs to a team with no quarterbacks, which is like winning a beauty pageant and then finding out the next round is swimming.',
      },
      {
        type: 'paragraph',
        text: 'The Long Snappers are 3.3 points back, carried by Parker Washington and Woody Marks, a pair of names I’d swear Reese made up. They combined for 37.6. Reese also started Tucker Kraft, who put up a zero, so let’s call it a hot streak and not a gift.',
      },
      { type: 'quote', text: 'It was an open bar, and some of you ordered milk.' },
      { type: 'heading', text: 'The hall of shame' },
      {
        type: 'stat',
        label: 'Everybody’s bad idea',
        value: 'Rico Dowdle, 2.0 points',
        note: 'Five teams had him. Five! That’s a support group.',
      },
      {
        type: 'paragraph',
        text: 'Casey, buddy, come sit by the desk. The Two-Minute Warnings took Aaron Rodgers and Jalen Hurts, got 14.0 points from the two of them combined, and then watched both lose. Rodgers alone managed 1.84. That isn’t a fantasy score, that’s a gas price from my childhood.',
      },
      {
        type: 'paragraph',
        text: 'And way down at the bottom, 75 points behind the leader, we find Wide Right. Parker named a team after the most famous miss in playoff history and then built a tribute to it. Jakobi Meyers, George Kittle, Stefon Diggs and Nico Collins: four real, professional pass catchers, nine points between them. You couldn’t do that on purpose. I’d honestly like to see you try.',
      },
      { type: 'heading', text: 'Who’s still standing' },
      {
        type: 'paragraph',
        text: 'Every team in this league has nine or ten players left, so nobody is dead yet, only embarrassed. Nine of you are sitting on Jaxon Smith-Njigba, who spent the weekend on a bye, resting up and not thinking about you at all.',
      },
      {
        type: 'call',
        pick: 'Victory Formation',
        text: 'Victory Formation is still in first after the Divisional round. Who needs a quarterback? Not Sam! I have never felt better about anything, and I was once engaged to a weather girl named Misty Doppler.',
      },
    ],
  },
  {
    title: 'Sudden Death lives up to the billing',
    summary:
      'Riley grabs the lead, Sam finds out what quarterbacks are for, and two of you paid for a defense that scored less than nothing.',
    body: [
      {
        type: 'paragraph',
        text: 'What’s up, Sportsfans?! Your old pal Blitz is back at the big desk, and before we go any further, I need to address something. Last week I told you Victory Formation would still be in first place. Victory Formation is in fourth. I’ve spoken to my producers, and we agree that the fault lies with Sam.',
      },
      {
        type: 'paragraph',
        text: 'It turns out that playing a playoff round with no quarterbacks has a downside. Sam managed 82.7 points, third worst in the league, and went from the penthouse to the mailroom in one weekend. You had a lead, my friend. Now you have a fun story.',
      },
      { type: 'heading', text: 'Around the league' },
      { type: 'scores' },
      {
        type: 'paragraph',
        text: 'Two overtimes! The Broncos dropped the Bills 33-30, and the Rams sneaked past the Bears by three. And then there was Seattle 41, San Francisco 6, a game so lopsided that I went and got my shoes shined in the second quarter and came back a better-informed man.',
      },
      { type: 'heading', text: 'The big board' },
      { type: 'standings' },
      {
        type: 'paragraph',
        text: 'Your new leader is Sudden Death, and Riley earned it with the best score of the week, 125.4. Bo Nix went for 24.1 and was sitting on one roster in this entire league. Add the Broncos defense and Kyren Williams, who led everybody with 25.7, and that’s how you kick a door in without spilling your drink.',
      },
      {
        type: 'paragraph',
        text: 'Pour one out for the five teams who rode Josh Allen. He gave you 21.9 on his way out, which was very polite of him, and now he’s gone, along with the part of your roster that worked. Eight of you lost Christian McCaffrey on the same weekend. I’d say check on your friends, but you’re all in here.',
      },
      { type: 'heading', text: 'The highlight reel' },
      {
        type: 'stat',
        label: 'Nobody else saw it',
        value: 'Seattle Seahawks D/ST, 24.0 points',
        note: 'Only Goal Line Stand had them. Morgan looked at a whole field of shiny superstars and said, “I’ll take the defense.” Same energy as ordering the soup, and the soup was incredible.',
      },
      { type: 'heading', text: 'The hall of shame' },
      {
        type: 'stat',
        label: 'Less than nothing',
        value: 'San Francisco 49ers D/ST, -2.0 points',
        note: 'Pick Six Pack and Wild Card Bandits would have done better with an empty chair. The chair gives up zero.',
      },
      {
        type: 'paragraph',
        text: 'Drew survived that, because Pick Six Pack still put up 112.8. Taylor did not. The Wild Card Bandits scored 62.8 with a negative defense, 0.2 from AJ Barner and a single point from Hunter Henry, and slid from ninth to dead last. A bandit is supposed to take things from other people, Taylor. This was a donation.',
      },
      {
        type: 'quote',
        text: 'You had a lead, my friend. Now you have a fun story.',
      },
      {
        type: 'paragraph',
        text: 'The beneficiary is Wide Right, who climbed two spots to tenth on 101.1 points. Parker! Look at you, up off the canvas! Tenth place, baby! Please don’t call your mother yet.',
      },
      { type: 'heading', text: 'Who’s still standing' },
      {
        type: 'paragraph',
        text: 'Sudden Death, Hail Mary Poppins and Pick Six Pack each have six players left, the most in the league. Quinn and Hail Mary Poppins are 14.6 points back in second, quietly, like somebody who has already read the last page.',
      },
      {
        type: 'call',
        pick: 'Sudden Death',
        text: 'Sudden Death holds the lead through the Conference round. I know what I said last week. That was the old Blitz. The old Blitz didn’t have this tie on.',
      },
    ],
  },
  {
    title: 'A spoonful of Nacua',
    summary:
      'Hail Mary Poppins floats into first, Riley is stuck hoping for a tight end, and Jordan finds out who everybody else picked.',
    body: [
      {
        type: 'paragraph',
        text: 'What’s up, Sportsfans?! I’d like to open with a correction, a retraction and a small glass of sherry. I said Sudden Death would hold the lead. Sudden Death did not hold the lead. That’s two weeks, two guarantees and two funerals, and at this point you should all be begging me to pick somebody else.',
      },
      {
        type: 'paragraph',
        text: 'Hail Mary Poppins scored 100.3 in a round with only two games in it, and nobody else got to 80. Quinn floated down out of the clouds with an umbrella and a carpet bag, and it turns out the bag had Puka Nacua in it.',
      },
      { type: 'heading', text: 'Around the league' },
      { type: 'scores' },
      {
        type: 'paragraph',
        text: 'Seattle 31, Los Angeles 27: touchdowns, drama, beautiful people running very fast. New England 10, Denver 7: a hostage situation with a halftime show. I have seen more scoring at a church picnic, and I was asked to leave that church picnic.',
      },
      { type: 'heading', text: 'The big board' },
      { type: 'standings' },
      {
        type: 'paragraph',
        text: 'Look at what Quinn got this week. Nacua for 27.4, Jaxon Smith-Njigba for 26.3, Drake Maye for 15.9 and the Patriots defense for 14.0, with a little Broncos defense sprinkled on top. That’s not a roster, that’s a charcuterie board.',
      },
      {
        type: 'paragraph',
        text: 'Riley did nothing wrong, which is the cruelest way to lose. Sudden Death scored 78.0, second best in the league, and fell out of first anyway. Bo Nix, last week’s genius pick, came back with a zero, and that’s the thing about genius. It doesn’t do two shows.',
      },
      { type: 'heading', text: 'The hall of shame' },
      {
        type: 'stat',
        label: 'A cry for help',
        value: 'Fourth and Forever, 28.4 points',
        note: 'Lowest score of the round. At least the name turned out to be a very accurate forecast.',
      },
      {
        type: 'paragraph',
        text: 'Let’s talk about Jordan. Nine teams had Smith-Njigba and seven had Nacua, and between them those two scored 53.7 points. Fourth and Forever had neither. Jordan went to the buffet, walked right past the prime rib, and came back with TreVeyon Henderson, who gave three of you half a point. Half! They had to cut it in two to serve it.',
      },
      {
        type: 'paragraph',
        text: 'Wide Right is back in last place, so you can all relax, nature is healing. Parker got two good weeks of sleep up in tenth. All right, one.',
      },
      {
        type: 'quote',
        text: 'Riley did nothing wrong, which is the cruelest way to lose.',
      },
      { type: 'heading', text: 'What the Super Bowl comes down to' },
      {
        type: 'paragraph',
        text: 'Put the kids to bed, because Blitz is about to do math. Quinn leads by 7.8. Both teams have Smith-Njigba, so he cancels out. That leaves Quinn with Drake Maye and the Patriots defense, and it leaves Riley with Hunter Henry, who has scored 3.2 points in the last two rounds combined.',
      },
      {
        type: 'paragraph',
        text: 'Riley, I’ve looked at this from every angle, including the good one. You need Hunter Henry to outscore his own quarterback and his own defense, with eight points to spare. I believe in miracles. I’ve got a signed photo of one. I just wouldn’t put a deposit down.',
      },
      {
        type: 'call',
        pick: 'Hail Mary Poppins',
        text: 'Hail Mary Poppins wins the whole thing. Quinn, I’m so sorry. I had to pick somebody.',
      },
    ],
  },
  {
    title: 'Hail Mary Poppins, practically perfect',
    summary: 'Quinn wins it all, Morgan’s beloved defense steals third, and Blitz Kensington finally gets one right.',
    body: [
      {
        type: 'paragraph',
        text: 'What’s up, Sportsfans?! Dim the lights. Cue the strings. Hail Mary Poppins is your champion with 413.5 points, and I would like it entered into the permanent record that Blitz Kensington called it. One for three! In this business, that’s a Hall of Fame plaque and a cologne deal.',
      },
      { type: 'heading', text: 'The big one' },
      { type: 'scores' },
      {
        type: 'paragraph',
        text: 'Seattle 29, New England 13. If you wanted fireworks, I hope you brought your own. Smith-Njigba, the pride of nine different rosters in this league, chose the biggest stage in sports to give you 4.7 points. Nine of you felt that at the same time. Somewhere, a seismograph twitched.',
      },
      { type: 'heading', text: 'The final standings' },
      { type: 'standings' },
      {
        type: 'paragraph',
        text: 'Quinn was fourth after the first round, then second, then first, and then simply refused to leave. No drama, no panic, no talking trash, which frankly made it very hard to cover. Drake Maye put up 17.5 in a loss and that was that. It’s a jolly holiday, Quinn. Wear the hat.',
      },
      {
        type: 'paragraph',
        text: 'Riley finishes 21.7 points short in second. Hunter Henry needed the game of a lifetime and delivered 4.6 points, which is the game of a Tuesday. Sudden Death is a wonderful name for a team right up until you have to say it to the family at dinner.',
      },
      { type: 'heading', text: 'The highlight reel' },
      {
        type: 'stat',
        label: 'Star of the show',
        value: 'Seattle Seahawks D/ST, 23.0 points',
        note: 'Still on exactly one roster. Morgan ordered the soup again, and it was still incredible.',
      },
      {
        type: 'paragraph',
        text: 'This is my favorite thing that happened all month. Goal Line Stand never had Smith-Njigba. What Morgan had was the Seattle defense, and over three games that defense scored 52 points while the superstar everybody else picked scored 40.4. Morgan jumped from sixth to third on the final night, stepping over Sam, Drew and Reese like they were luggage.',
      },
      { type: 'heading', text: 'The hall of shame' },
      {
        type: 'paragraph',
        text: 'Reese, I need you to be brave. The Long Snappers sat in third place going into the Super Bowl, scored 5.7 points and woke up in sixth. That’s three spots in one evening. I’ve seen people fall down a flight of stairs with more resistance.',
      },
      {
        type: 'paragraph',
        text: 'AJ Barner had 2.5 points in his first two games and 13.4 in the Super Bowl. The Two-Minute Warnings and Wild Card Bandits both had him, and both were already so far out of it that it was like getting a standing ovation in an empty theater.',
      },
      {
        type: 'quote',
        text: 'One for three! In this business, that’s a Hall of Fame plaque and a cologne deal.',
      },
      {
        type: 'paragraph',
        text: 'And Parker. Sweet Parker. Wide Right finishes last, 145 points behind the winner, having opened the playoffs in twelfth and closed them in twelfth, with a brief vacation in tenth. A lesser anchor would pile on. I’m going to pile on: you named it Wide Right!',
      },
      {
        type: 'paragraph',
        text: 'That’s our season, Sportsfans. Congratulations to Quinn, condolences to everyone else, and a reminder that next year you can once again pick absolutely anybody you want. You’ll have no excuse then, either. Good night, and good hair.',
      },
    ],
  },
]
