'use client'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Crown } from 'lucide-react'
import { Gridiron } from '@/components/ui/gridiron'
import { MascotFace, MascotLegs } from '@/components/ui/mascot'
import { HOST } from '@/content/host'
import type { Scramble } from '@/lib/shuffle/choreograph'
import { MASCOT_COLORS, mascotColors } from '@/lib/mascots'
import { useClock } from '@/lib/use-clock'

const HIDING = ['Don’t look at me', 'I’m not here', 'Please, I have kids']
const STILL_MS = 8000

/** The standings as a bar fight: some climb, one gets the boot and a few hide. */
export function StandingsScramble({
  scramble: { cast, beats },
  round,
  paused,
  onDone,
}: {
  scramble: Scramble
  round: string
  paused: boolean
  onDone: () => void
}) {
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches),
    [beat, setBeat] = useState(still ? beats.length - 1 : 0),
    b = beats[beat],
    last = beat === beats.length - 1,
    whistle = beat >= beats.length - 2
  useClock(beat, still ? STILL_MS : b.ms, paused, () => (last ? onDone() : setBeat(beat + 1)))
  const cowards = cast.filter((a) => a.role === 'coward')
  return (
    <div
      className="scramble absolute inset-0 overflow-hidden bg-[#0c1a35] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] md:px-10"
      style={{ '--lanes': cast.length } as React.CSSProperties}
    >
      <Gridiron motion="drift" />
      <div className="scramble-stage">
        <div className="scramble-head">
          <div className="text-[13px] font-medium text-[#ff9a52] md:text-[16px]">
            Heading into the {round === 'Super Bowl' ? round : `${round} round`}
          </div>
          <h2 className="display whitespace-nowrap text-[clamp(26px,8vw,30px)] leading-none md:text-[clamp(34px,4.4vw,60px)]">
            {whistle ? 'The new order' : 'The scramble'}
          </h2>
        </div>
        <div className="scramble-board">
          <ol className="relative" style={{ height: 'calc(var(--lanes) * var(--lane))' }} aria-label="Standings">
            {/* Drawn in a fixed order so each plate keeps its place in the page while it moves. */}
            {cast.map((a) => {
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
                  <div className="scramble-enter h-full" style={{ animationDelay: `${150 + lane * 90}ms` }}>
                    <div className="scramble-body" aria-hidden>
                      <div
                        className={`relative flex h-full items-center gap-2.5 rounded-lg pl-1.5 pr-3 shadow-[0_3px_0_rgba(0,0,0,.35)] ${a.mine ? 'bg-[#ffdcc2] ring-[3px] ring-[#f47321]' : 'bg-[#f5f8fd]'} text-[#14100c]`}
                      >
                        <span className="relative flex h-full shrink-0 items-center">
                          <MascotLegs color={mascotColors(a.mascot).legs} />
                          <MascotFace color={mascotColors(a.mascot).helmet} move={move} />
                        </span>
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
        <div className="scramble-host">
          <div className="flex shrink-0 items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={HOST.avatar} alt="" className="scramble-avatar" />
            <div className="hidden md:block">
              <div className="display text-[26px] leading-none">{HOST.name}</div>
              <div className="mt-1 text-[14px] text-[#c9d6ee]">{HOST.title}</div>
            </div>
          </div>
          {/* A new key per line, so the whole bubble pops each time there is something new to read. */}
          <p key={beat} className="scramble-bubble scramble-pop">
            <span>
              <span className="sr-only">{HOST.name}: </span>
              {b.line}
            </span>
          </p>
        </div>
      </div>
      {last && <Confetti />}
    </div>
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
            background: MASCOT_COLORS[i % 10],
            '--t': `${1700 + ((i * 271) % 1300)}ms`,
            '--d': `${(i * 89) % 900}ms`,
            '--spin': `${360 + ((i * 97) % 720)}deg`,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
)
