/** A stopwatch with a football for its hand: the O in Overtime. */
import { LEAGUES_PATH, OVERTIME_PATH, WORDMARK } from './logo-paths'

export const BRAND = { navy: '#12284f', orange: '#f47321', white: '#f5f8fd' }

export function MarkShapes({
  ink,
  ball = BRAND.orange,
  lace = '#ffffff',
}: {
  ink: string
  ball?: string
  lace?: string
}) {
  return (
    <>
      <g fill={ink}>
        <rect x="41" y="1.5" width="18" height="8.5" rx="2.6" />
        <rect x="46" y="8" width="8" height="9" />
        <rect x="-6" y="-3.6" width="12" height="7.2" rx="2.2" transform="translate(80.5 24.5) rotate(45)" />
        <path
          fillRule="evenodd"
          d="M50 15.5a41 41 0 1 0 0 82 41 41 0 0 0 0-82Zm0 11a30 30 0 1 1 0 60 30 30 0 0 1 0-60Z"
        />
      </g>
      <g transform="translate(50 56.5) rotate(-45)">
        <path fill={ball} d="M-25.5 0C-14-17.5 14-17.5 25.5 0 14 17.5-14 17.5-25.5 0Z" />
        <path stroke={lace} strokeWidth="3" strokeLinecap="round" d="M-10.5 0h21M-6-4.2v8.4M0-4.2v8.4M6-4.2v8.4" />
      </g>
    </>
  )
}
export function Mark({
  size = 40,
  ink = 'currentColor',
  className,
}: {
  size?: number
  ink?: string
  className?: string
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 99" className={className} aria-hidden>
      <MarkShapes ink={ink} />
    </svg>
  )
}
const W = WORDMARK,
  RULE = W.leaguesLeft - 8 - W.x
export function LogoShapes({ ink }: { ink: string }) {
  return (
    <>
      <MarkShapes ink={ink} />
      <g transform={`translate(${112 - W.x} ${(99 - W.bottom - W.top) / 2 + 0.5})`}>
        <path fill={ink} d={OVERTIME_PATH} />
        <path fill={BRAND.orange} d={LEAGUES_PATH} />
        <path fill={BRAND.orange} d={`M${W.x + 3} ${W.leaguesMid - 2.2}h${RULE}l-1 4.4h-${RULE}z`} />
      </g>
    </>
  )
}
export const LOGO_WIDTH = Math.ceil(112 + W.width + 2)
export function Logo({
  height = 40,
  ink = 'currentColor',
  className,
}: {
  height?: number
  ink?: string
  className?: string
}) {
  return (
    <svg
      height={height}
      width={(height * LOGO_WIDTH) / 99}
      viewBox={`0 0 ${LOGO_WIDTH} 99`}
      className={className}
      role="img"
      aria-label="Overtime Leagues"
    >
      <LogoShapes ink={ink} />
    </svg>
  )
}
