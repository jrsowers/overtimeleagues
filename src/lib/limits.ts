/** Leagues one person can run in a season, and leagues they can play in. The database holds the same line (`guard_caps`). */
export const MAX_RUN = 5
export const MAX_JOINED = 5
/** Teams in one league. The database holds the same most (`join_league`). Every one gets its own character (`mascotColors`). */
export const MIN_TEAMS = 4
export const MAX_TEAMS = 50
/** The choices for a league's maximum. Any number of teams up to it can play. */
export const TEAM_LIMITS = [10, 15, 20, 25, 30, 35, 40, 45, 50]
/** Emailed invites in any 24 hours. They share the daily email allowance with sign-in emails, and each one leads to a sign-in email too. */
export const INVITES_PER_PERSON = 20
export const INVITES_PER_SITE = 30
export const INVITES_PER_ADDRESS = 2
/** Group messages in any 24 hours. */
export const MESSAGES_PER_LEAGUE = 3
export const MESSAGES_PER_PERSON = 6
export const AT_RUN_CAP = `You’re running ${MAX_RUN} leagues, which is the most one person can run in a season.`
export const AT_JOIN_CAP = `You’re playing in ${MAX_JOINED} leagues, which is the most one person can play in a season.`
export type Updates = 'auto' | 'manual' | 'both'
