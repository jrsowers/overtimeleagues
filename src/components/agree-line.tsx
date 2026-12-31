import Link from 'next/link'

/** Goes with any form that starts something: signing in, or asking for a league. */
export function AgreeLine({ button }: { button: string }) {
  const link = 'tap-target inline-flex items-center text-brand underline'
  return (
    <p className="mt-3 text-[14px] leading-relaxed text-muted">
      By choosing {button}, you agree to our{' '}
      <Link href="/terms" className={link}>
        terms
      </Link>{' '}
      and{' '}
      <Link href="/privacy" className={link}>
        privacy policy
      </Link>
      .
    </p>
  )
}
