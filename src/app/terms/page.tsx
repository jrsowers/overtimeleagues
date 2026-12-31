import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, Mail } from '@/components/legal-page'
import { TEAM_EMAIL } from '@/content/contact'
export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'The rules for using Overtime Leagues.',
}

export default function Page() {
  return (
    <LegalPage title="Terms of Service" updated="December 31, 2026">
      <p>
        Overtime Leagues is a free fantasy football site run by James Sowers. By using it, you agree to these terms. If
        you don’t agree with them, please don’t use the site.
      </p>

      <h2>Who can play</h2>
      <p>
        You must be at least 13 to use this site. You must be at least 18, or the legal age where you live if that’s
        higher, to run a league or to play in one with an entry fee.
      </p>

      <h2>Entry fees and prizes</h2>
      <ul>
        <li>The site is free. We don’t charge you to play or to run a league, and we take no cut of anything.</li>
        <li>
          A League Manager can choose to set an entry fee. That’s an arrangement between them and their players. We
          never collect, hold or pay out money, and we aren’t responsible for fees, prizes or refunds.
        </li>
        <li>
          You’re responsible for making sure a league with a fee is legal where you live, and for following the rules of
          any payment app you use.
        </li>
      </ul>

      <h2>Running a league</h2>
      <p>
        We review every request to start a league and can turn one down. League Managers are responsible for their
        league, the people they invite and the messages they send. Only invite people you know.
      </p>

      <h2>Rosters and scoring</h2>
      <ul>
        <li>
          Rosters lock an hour before the first Wild Card game, unless your league sets an earlier time. Nothing about a
          roster can change after that.
        </li>
        <li>
          Scores follow{' '}
          <Link className="tap-target inline-flex items-center" href="/rules">
            our rules
          </Link>
          . The stats come from outside companies and can be late, wrong or corrected afterward, so scores and standings
          can change too.
        </li>
      </ul>

      <h2>Playing fair</h2>
      <p>
        Don’t break the law, harass people, send spam, pretend to be someone else, or try to break into the site or
        disrupt it. Keep team and league names decent. We can remove a team, a league or a person that breaks these
        terms.
      </p>

      <h2>Not connected to the NFL</h2>
      <p>
        Overtime Leagues isn’t affiliated with or endorsed by the NFL, its teams or players, ESPN, or Sleeper. Team and
        player names belong to their owners. Our sportscaster, Blitz Kensington, is a made-up character.
      </p>

      <h2>No guarantees</h2>
      <p>
        We run this site for fun and do our best to keep it working, but we offer it as it is, with no guarantees. It
        may have mistakes, go down or shut down. As far as the law allows, we aren’t responsible for losses that come
        from using it, including lost prizes.
      </p>

      <h2>Your information</h2>
      <p>
        Our{' '}
        <Link className="tap-target inline-flex items-center" href="/privacy">
          privacy policy
        </Link>{' '}
        explains what we collect and who can see it.
      </p>

      <h2>Changes and questions</h2>
      <p>
        If we change these terms, we’ll update the date at the top. If you keep using the site after that, the new terms
        apply. Questions go to <Mail to={TEAM_EMAIL} />.
      </p>
    </LegalPage>
  )
}
