import type { Metadata } from 'next'
import { LegalPage, Mail } from '@/components/legal-page'
import { TEAM_EMAIL } from '@/content/contact'
export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What Overtime Leagues collects, who can see it, and how to have it deleted.',
}

export default function Page() {
  return (
    <LegalPage title="Privacy Policy" updated="December 31, 2026">
      <p>
        Overtime Leagues is a small fantasy football site run by James Sowers. We collect what we need to run your
        league. We don’t sell your information, and we don’t use advertising trackers.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>If you play:</strong> your email address, your name, your team name and your roster. If your league
          has an entry fee, we also keep whether you’ve said you paid, and what your League Manager records about it.
        </li>
        <li>
          <strong>If you ask to start a league:</strong> your name, your email address and your answers on the form.
        </li>
        <li>
          <strong>If you run a league:</strong> its settings, the messages you send, and the payment usernames or links
          you choose to show. We never ask for card or bank account numbers.
        </li>
        <li>
          <strong>If you send feedback:</strong> your name, your email address and what you wrote. It reaches us as an
          email.
        </li>
        <li>
          <strong>If a League Manager invites you by email:</strong> we use your address to send that one invite, and we
          don’t save it.
        </li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>People in your league see your name, your team name and whether your entry fee is recorded.</li>
        <li>Nobody else in your league sees your roster until rosters lock. After that, the whole league does.</li>
        <li>
          Your League Manager never sees your email address on this site. If you reply to an email from them, they’ll
          see the address you replied from.
        </li>
        <li>People in your league, and anyone with its invite link, may see how the League Manager takes payment.</li>
      </ul>

      <h2>Companies that help us run the site</h2>
      <ul>
        <li>Supabase stores our database and handles sign-in.</li>
        <li>Vercel hosts the site. Like any web host, it sees your IP address when you visit.</li>
        <li>Resend sends our emails, and ImprovMX forwards the emails you send us.</li>
        <li>
          Anthropic makes Claude, the AI tool that helps write some weekly recaps. For those leagues, it sees the league
          name, team names, managers’ names, rosters, scores and any prizes. It doesn’t get your email address.
        </li>
        <li>
          Player photos and team logos load from Sleeper and ESPN, so those companies see your IP address when a page
          shows them.
        </li>
      </ul>

      <h2>Cookies</h2>
      <p>We set these ourselves:</p>
      <ul>
        <li>One keeps you signed in.</li>
        <li>One remembers the email address you’re signing in with, for an hour.</li>
        <li>One remembers that you’ve seen the roster builder tour.</li>
        <li>One counts visits, as described next.</li>
      </ul>
      <p>Your browser also remembers which round’s opening animation you’ve watched.</p>

      <h2>How we count visits</h2>
      <p>
        We want to know which ads work. If you follow one of our ads, the link includes the ad’s name. A cookie
        remembers that name, and which steps you’ve reached, such as opening the roster builder. It lasts 30 days and
        holds nothing that identifies you. What we save is a daily total for each ad.
      </p>
      <p>
        We don’t count you when you’re signed in, or if your browser sends a Global Privacy Control signal. The company
        that showed you the ad has its own privacy policy.
      </p>

      <h2>Keeping the site safe</h2>
      <p>
        To stop people from flooding our forms, we count tries using a scrambled code made from your IP address or email
        address. We don’t save the address itself for this, and old codes are cleared after a few days of use.
      </p>

      <h2>Emails</h2>
      <p>
        We email you to sign you in, to answer a request, and to send updates about your league. Every league update has
        a link to turn those emails off.
      </p>

      <h2>Seeing or deleting your information</h2>
      <p>
        We keep league information so you can look back at past seasons. To get a copy of yours, fix it or have it
        deleted, email <Mail to={TEAM_EMAIL} /> from the address you signed up with. If your league has already started,
        we may keep its scores and remove your name.
      </p>

      <h2>Children</h2>
      <p>
        This site isn’t for anyone under 13. If you think a child has given us information, tell us and we’ll delete it.
      </p>

      <h2>Changes and questions</h2>
      <p>
        If we change this policy, we’ll update the date at the top. Questions go to <Mail to={TEAM_EMAIL} />.
      </p>
    </LegalPage>
  )
}
