'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Crown } from 'lucide-react'
import { HOST } from '@/content/host'
import type { Move, Scramble } from '@/lib/shuffle/choreograph'

const HELMETS = [
  '#f47321',
  '#3f8efc',
  '#2fb573',
  '#e5484d',
  '#f5c542',
  '#9b6cf0',
  '#20b8c9',
  '#ef6fae',
  '#a3c644',
  '#d08a4a',
]
const HIDING = ['Don’t look at me', 'I’m not here', 'Please, I have kids']
const STILL_MS = 6000

/** The standings as a bar fight: some climb, one gets the boot and a few hide. */
export function StandingsScramble({
  scramble: { cast, beats },
  round,
  onDone,
}: {
  scramble: Scramble
  round: string
  onDone: () => void
}) {
  const [beat, setBeat] = useState(() =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? beats.length - 1 : 0,
    ),
    still = useRef(beat === beats.length - 1),
    b = beats[beat],
    last = beat === beats.length - 1,
    whistle = beat >= beats.length - 2
  useEffect(() => {
    const t = window.setTimeout(
      () => (beat === beats.length - 1 ? onDone() : setBeat(beat + 1)),
      still.current ? STILL_MS : beats[beat].ms,
    )
    return () => window.clearTimeout(t)
  }, [beat, beats, onDone])
  const cowards = cast.filter((a) => a.role === 'coward')
  return (
    <div
      className="scramble absolute inset-0 flex flex-col items-center overflow-hidden bg-[#0c1a35] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]"
      style={{ '--lanes': cast.length } as React.CSSProperties}
    >
      <div
        className="absolute inset-0"
        style={{ background: 'repeating-linear-gradient(100deg, rgba(255,255,255,.05) 0 3px, transparent 3px 9vw)' }}
      />
      <div className="relative w-full max-w-2xl pr-20">
        <div className="text-[13px] font-medium text-[#ff9a52]">
          Heading into the {round === 'Super Bowl' ? round : `${round} round`}
        </div>
        <h2 className="display text-[30px] leading-none sm:text-[40px]">
          {whistle ? 'The new order' : 'The scramble'}
        </h2>
      </div>
      <div className="relative my-auto w-full max-w-2xl py-2">
        <ol className="relative" style={{ height: 'calc(var(--lanes) * var(--lane))' }} aria-label="Standings">
          {/* Drawn in a fixed order so each plate keeps its place in the page while it moves. */}
          {cast.map((a, i) => {
            const move = b.moves[a.id],
              lane = b.order.indexOf(a.id),
              diff = a.from - a.to
            return (
              <li
                key={a.id}
                className="scramble-row"
                data-move={move}
                style={{ '--at': lane } as React.CSSProperties}
                aria-label={`${a.name}, ${a.to}${diff ? `, was ${a.from}` : ', no change'}`}
              >
                <div
                  className="scramble-enter h-full"
                  style={{ animationDelay: `${150 + b.order.indexOf(a.id) * 70}ms` }}
                >
                  <div className="scramble-body" aria-hidden>
                    <svg
                      className="absolute bottom-[-11px] left-5 h-[17px] w-14"
                      viewBox="0 0 48 14"
                      fill="none"
                      stroke={HELMETS[i % HELMETS.length]}
                      strokeWidth="5"
                      strokeLinecap="round"
                    >
                      <path className="scramble-leg" d="M14 0v10" />
                      <path className="scramble-leg" d="M30 0v10" />
                    </svg>
                    <div
                      className={`relative flex h-full items-center gap-2.5 rounded-lg pl-1.5 pr-3 shadow-[0_3px_0_rgba(0,0,0,.35)] ${a.mine ? 'bg-[#ffdcc2] ring-[3px] ring-[#f47321]' : 'bg-[#f5f8fd]'} text-[#14100c]`}
                    >
                      <Face color={HELMETS[i % HELMETS.length]} move={move} />
                      {whistle && (
                        <span className="scramble-pop display w-7 shrink-0 text-center text-[24px] tnum">{a.to}</span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-[15.5px] font-semibold sm:text-[17px]">
                        {a.name}
                      </span>
                      {a.mine && <span className="shrink-0 text-[13px] font-semibold text-[#a53d06]">You</span>}
                      {last && a.to === 1 && <Crown className="scramble-pop shrink-0 text-[#b27a00]" size={22} />}
                      {whistle && diff !== 0 && (
                        <span
                          className={`scramble-pop flex shrink-0 items-center text-[15px] font-bold tnum ${diff > 0 ? 'text-[#12703f]' : 'text-[#b3261e]'}`}
                        >
                          {diff > 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                          {Math.abs(diff)}
                        </span>
                      )}
                      {move === 'cower' &&
                        !whistle &&
                        beat > 0 &&
                        cowards[(beat - 1) % cowards.length]?.id === a.id && (
                          <span className="scramble-pop shrink-0 whitespace-nowrap rounded-full bg-[#0c1a35] px-3 py-1 text-[12.5px] font-medium text-white">
                            {HIDING[beat % HIDING.length]}
                          </span>
                        )}
                      {move === 'kicked' && <Boot />}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="relative flex w-full max-w-2xl items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HOST.avatar}
          alt=""
          className="size-16 shrink-0 rounded-full border-2 [@media(max-height:620px)]:size-12 border-[#f47321] object-cover"
        />
        <div className="flex min-h-[76px] min-w-0 flex-1 items-center rounded-lg bg-white/10 px-4 py-2.5 [@media(max-height:620px)]:min-h-[52px] [@media(max-height:620px)]:py-1.5">
          <p
            key={beat}
            className="scramble-pop line-clamp-3 text-[15px] font-medium leading-snug sm:text-[16.5px] [@media(max-height:620px)]:line-clamp-2 [@media(max-height:620px)]:text-[14px]"
          >
            <span className="sr-only">{HOST.name}: </span>
            {b.line}
          </p>
        </div>
      </div>
      {last && <Confetti />}
    </div>
  )
}

/** A helmet with a face in it. The eyes and mouth carry the whole performance. */
function Face({ color, move }: { color: string; move: Move }) {
  const scared = move === 'cower',
    hurt = move === 'kicked',
    mad = move === 'climb' || move === 'kick',
    happy = move === 'cheer'
  return (
    <svg viewBox="0 0 48 44" className="h-[92%] max-h-12 w-auto shrink-0 overflow-visible">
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
    </svg>
  )
}
const Boot = () => (
  <span className="scramble-pow pointer-events-none absolute -left-3 top-1/2 z-10 -mt-9">
    <svg viewBox="0 0 90 72" className="h-[72px] w-[90px]">
      <path
        d="m45 1 8 15 17-8-4 17 22 4-18 12 12 17-20-4-4 17-13-13-14 12-3-18-21 2 14-15L3 27l21-3-3-17 16 9Z"
        fill="#f5c542"
        stroke="#14100c"
        strokeWidth="2.500"
        strokeLinejoin="round"
      />
      <path d="M33 22h13v17l15 6q5 3 4 8H33Z" fill="#14100c" />
      <path d="M36 55v4m7-4v4m9-4v4m8-4v4" stroke="#14100c" strokeWidth="3" />
    </svg>
  </span>
)
const Confetti = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: 44 }, (_, i) => (
      <span
        key={i}
        className="scramble-confetti"
        style={
          {
            left: `${(i * 37) % 100}%`,
            background: HELMETS[i % HELMETS.length],
            '--t': `${1700 + ((i * 271) % 1300)}ms`,
            '--d': `${(i * 89) % 900}ms`,
            '--spin': `${360 + ((i * 97) % 720)}deg`,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
)
