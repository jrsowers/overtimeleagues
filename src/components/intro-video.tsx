'use client'
import Link from 'next/link'
import { useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { Play } from 'lucide-react'

type Shape = 'wide' | 'tall'
const SIZE = { wide: [1280, 720], tall: [720, 1280] } as const
const shapeForScreen = (): Shape => (window.matchMedia('(orientation: portrait)').matches ? 'tall' : 'wide')

function Film({ shape, ref }: { shape: Shape; ref: Ref<HTMLVideoElement> }) {
  return (
    <video
      ref={ref}
      src={`/video/how-it-works-${shape}.mp4`}
      poster={`/video/how-it-works-${shape}.jpg`}
      width={SIZE[shape][0]}
      height={SIZE[shape][1]}
      controls
      playsInline
      tabIndex={0}
      aria-label="A two-minute video about how an Overtime League works"
      className="block h-auto w-full"
    />
  )
}

/**
 * The homepage's intro video. Nothing downloads until someone asks for it, and
 * closing it takes the video off the page. Every word is on screen, so it works
 * without sound. The files are made in the separate video project.
 */
export function IntroVideo({ className = '' }: { className?: string }) {
  const [shape, setShape] = useState<Shape | null>(null),
    dialog = useRef<HTMLDialogElement>(null),
    video = useRef<HTMLVideoElement>(null)
  const open = () => {
    // Phones only allow sound when play() runs inside the tap itself.
    flushSync(() => setShape(shapeForScreen()))
    dialog.current?.showModal()
    video.current?.focus()
    video.current?.play().catch(() => {})
  }
  return (
    <>
      <button type="button" onClick={open} className={`btn ${className}`}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-white">
          <Play size={15} fill="currentColor" className="ml-0.5" aria-hidden />
        </span>
        Watch How It Works
      </button>
      <dialog
        ref={dialog}
        aria-label="How It Works"
        onClose={() => setShape(null)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto max-h-none max-w-none rounded-xl bg-[#0c1a35] text-[#f5f8fd] backdrop:bg-black/80"
      >
        {shape && (
          // The width follows the height that's left, so the video and its buttons always fit the screen.
          <div
            style={{
              width: `min(100vw - 24px, 1120px, (100dvh - 100px) * ${SIZE[shape][0] / SIZE[shape][1]})`,
            }}
          >
            <Film ref={video} shape={shape} />
            {/* The video ends on a picture of this button, so the real one waits beneath it. */}
            <div className="flex items-center justify-between gap-3 p-3">
              <Link href="/start" className="btn btn-accent whitespace-nowrap !px-3.5">
                Start A League
              </Link>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="btn border border-white/45 !bg-transparent !text-white hover:!bg-white/10"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}

/**
 * The same video on its own page, /intro, for sharing. It waits for a click
 * too: browsers won't start sound without one.
 */
export function WatchVideo() {
  const [shape, setShape] = useState<Shape | null>(null),
    video = useRef<HTMLVideoElement>(null)
  const play = () => {
    // Phones only allow sound when play() runs inside the tap itself.
    flushSync(() => setShape(shapeForScreen()))
    video.current?.focus()
    video.current?.play().catch(() => {})
  }
  // The width follows the height that's left under the logo and above the button.
  const fit = { wide: 'w-[min(100%,1120px,var(--room)*16/9)]', tall: 'w-[min(100%,var(--room)*9/16)]' }
  return (
    <div
      className={`overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15 [--room:max(100dvh-210px,70dvh)] ${
        shape ? fit[shape] : `${fit.wide} portrait:w-[min(100%,var(--room)*9/16)]`
      }`}
    >
      {shape ? (
        <Film ref={video} shape={shape} />
      ) : (
        <button type="button" onClick={play} className="group relative block w-full cursor-pointer">
          <picture>
            <source
              media="(orientation: portrait)"
              srcSet="/video/how-it-works-tall.jpg"
              width={SIZE.tall[0]}
              height={SIZE.tall[1]}
            />
            <img
              src="/video/how-it-works-wide.jpg"
              alt=""
              width={SIZE.wide[0]}
              height={SIZE.wide[1]}
              className="block h-auto w-full"
            />
          </picture>
          <span className="absolute inset-x-0 bottom-[3.5%] flex justify-center portrait:bottom-[9%]">
            <span className="btn whitespace-nowrap !bg-[#ebebeb] !text-[#0c1a35] group-hover:!bg-[#d9d9d9] [@media(max-height:480px)]:!min-h-9 [@media(max-height:480px)]:!py-0">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                <Play size={14} fill="currentColor" className="ml-0.5" aria-hidden />
              </span>
              Play Video
            </span>
          </span>
        </button>
      )}
    </div>
  )
}
