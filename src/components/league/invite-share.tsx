'use client'
import { useSyncExternalStore } from 'react'
import { Mail, Share } from 'lucide-react'
import { CopyButton } from '@/components/ui/form'

const never = () => () => {}
/**
 * These go out from the League Manager's own phone or email, so friends know who is asking.
 * `AddTeam` is the other way, a few emails a day from the site.
 */
export function InviteShare({ link, league }: { link: string; league: string }) {
  const canShare = useSyncExternalStore(
      never,
      () => typeof navigator.share === 'function',
      () => false,
    ),
    title = `Join ${league} on Overtime Leagues`,
    text = `You’re invited to ${league}, a fantasy football league for the NFL playoffs. Pick 16 players once and ride them to the Super Bowl.`
  return (
    <>
      <CopyButton text={link}>Copy link</CopyButton>
      {canShare && (
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => void navigator.share({ title, text, url: link }).catch(() => {})}
        >
          <Share size={16} aria-hidden />
          Text or share
        </button>
      )}
      <a
        className="btn btn-quiet"
        href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\nJoin here: ${link}`)}`}
      >
        <Mail size={16} aria-hidden />
        Email
      </a>
    </>
  )
}
