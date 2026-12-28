import { BookOpenText, ClipboardList, Newspaper, Settings2, Trophy, Wrench, type LucideIcon } from 'lucide-react'
export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}
export const leagueNav = (slug: string, o: { manages: boolean; settings: boolean; blitz: boolean }): NavItem[] => [
  { href: `/l/${slug}`, label: 'Leaderboard', icon: Trophy },
  { href: `/l/${slug}/roster`, label: 'Your Roster', icon: ClipboardList },
  { href: `/l/${slug}/recaps`, label: o.blitz ? 'Weekly Recaps' : 'League Updates', icon: Newspaper },
  { href: `/l/${slug}/rules`, label: 'Rules & Scoring', icon: BookOpenText },
  ...(o.settings ? [{ href: `/l/${slug}/settings`, label: 'League Settings', icon: Settings2 }] : []),
  // Only for whoever runs the league. The demo shows League Settings, locked, but never this.
  ...(o.manages ? [{ href: `/l/${slug}/tools`, label: 'Manager Tools', icon: Wrench }] : []),
]
