import { mascotColors } from '@/lib/mascots'
import type { Move } from '@/lib/shuffle/choreograph'

/** A helmet with a face in it. The eyes and mouth carry the whole performance. */
function Helmet({ color, move }: { color: string; move: Move }) {
  const scared = move === 'cower',
    hurt = move === 'kicked',
    mad = move === 'climb' || move === 'kick',
    happy = move === 'cheer'
  return (
    <>
      <path d="M4 24C4 10 13 2 25 2s20 8 20 20v4H30l-3 14H15C8 40 4 33 4 24Z" fill={color} />
      <path
        d="M20 4c8-2 16 1 20 8"
        stroke="#fff"
        strokeOpacity=".75"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="17" y="15" width="28" height="21" rx="9" fill="#f3c9a3" />
      <g stroke="#14100c" strokeWidth="2.4" strokeLinecap="round" fill="none">
        {hurt ? (
          <path d="m22 20 5 5m0-5-5 5m11-5 5 5m0-5-5 5" />
        ) : scared ? (
          <>
            <circle cx="25" cy="23" r="4" fill="#fff" strokeWidth="1.4" />
            <circle cx="36" cy="23" r="4" fill="#fff" strokeWidth="1.4" />
            <circle cx="23.4" cy="23" r="1.1" fill="#14100c" strokeWidth="1" />
            <circle cx="34.4" cy="23" r="1.1" fill="#14100c" strokeWidth="1" />
          </>
        ) : happy ? (
          <path d="M22 24q3-5 6 0m5 0q3-5 6 0" />
        ) : (
          <>
            <path d="M25 22.5v2m10-2v2" strokeWidth="3.4" />
            {mad && <path d="m21 17.5 7 2.4m11-2.4-7 2.4" />}
          </>
        )}
        {hurt ? (
          <ellipse cx="31" cy="31" rx="3.4" ry="2.8" fill="#14100c" />
        ) : scared ? (
          <path d="M25 31q1.5-2 3 0t3 0 3 0 3 0" strokeWidth="1.9" />
        ) : happy ? (
          <path d="M25 28.500q5.500 7 11 0Z" fill="#fff" strokeWidth="1.8" />
        ) : mad ? (
          <path d="M26 30.500h9" strokeWidth="3" />
        ) : (
          <path d="M27 30.500h6" />
        )}
      </g>
      {scared && <path d="M44 8q4 6 0 8t-3-4q1-2 3-4Z" fill="#8fd0ff" />}
      <path d="M45 29H33m12 6H31M41 27v10" stroke="#8b97ab" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </>
  )
}
/** The helmet on its own, for a stage that draws the legs separately. */
export const MascotFace = ({ color, move }: { color: string; move: Move }) => (
  <svg viewBox="0 0 48 44" className="h-[92%] max-h-12 w-auto shrink-0 overflow-visible">
    <Helmet color={color} move={move} />
  </svg>
)
const LEGS = ['M17 0v13h4', 'M31 0v13h4']
/** Hangs from the helmet it belongs to, behind the plate, so only the running part shows. */
export const MascotLegs = ({ color }: { color: string }) => (
  <svg
    className="absolute inset-x-0 top-[calc(100%-5px)] -z-10 w-full overflow-visible"
    viewBox="0 0 48 16"
    fill="none"
    stroke={color}
    strokeWidth="5.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {LEGS.map((d) => (
      <path key={d} className="scramble-leg" d={d} />
    ))}
  </svg>
)
/** A team's whole character, standing still. `n` is its place in the joining order. */
export const Mascot = ({ n, className = '' }: { n: number; className?: string }) => (
  <svg viewBox="0 0 48 58" className={`shrink-0 ${className}`} aria-hidden data-mascot={n}>
    <g
      transform="translate(0 41)"
      fill="none"
      stroke={mascotColors(n).legs}
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {LEGS.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
    <Helmet color={mascotColors(n).helmet} move="idle" />
  </svg>
)
