import { BookOpenText, ClipboardList, Newspaper, PieChart, Settings2, Trophy, type LucideIcon } from 'lucide-react'
export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}
export const leagueNav = (slug: string, o: { locked: boolean; commissioner: boolean }): NavItem[] => [
  { href: `/l/${slug}`, label: o.locked ? 'Leaderboard' : 'League home', icon: Trophy },
  { href: `/l/${slug}/roster`, label: 'My roster', icon: ClipboardList },
  { href: `/l/${slug}/picks`, label: 'Player picks', icon: PieChart },
  { href: `/l/${slug}/recaps`, label: 'Weekly recaps', icon: Newspaper },
  { href: `/l/${slug}/rules`, label: 'Rules and scoring', icon: BookOpenText },
  ...(o.commissioner ? [{ href: `/l/${slug}/commish`, label: 'Commissioner', icon: Settings2 }] : []),
]
