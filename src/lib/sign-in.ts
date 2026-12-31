/**
 * Remembers which address we just emailed, so coming back to the sign-in page (from the email, or
 * after a link that didn't work) offers the code box instead of starting over. The server sets it
 * and page scripts can't read it. It signs nobody in.
 */
export const SIGN_IN_COOKIE = 'overtime-sign-in'
/** As long as the email works. */
export const SIGN_IN_COOKIE_AGE = 60 * 60
/** Supabase says how long to wait only when this address was emailed moments ago. Otherwise the whole site is out of emails. */
export const justEmailed = (e: { code?: string; message: string }) =>
  e.code === 'over_email_send_rate_limit' && /after \d+ seconds?/i.test(e.message)
export const OLD_LINK =
  'That link is from an older email, or it was already used. Only the newest email from us works, for one hour.'
