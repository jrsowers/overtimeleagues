'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Play } from 'lucide-react'

type Shape = 'wide' | 'tall'
const SIZE = { wide: [1280, 720], tall: [720, 1280] } as const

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
    flushSync(() => setShape(window.matchMedia('(orientation: portrait)').matches ? 'tall' : 'wide'))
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
            <video
              ref={video}
              src={`/video/how-it-works-${shape}.mp4`}
              poster={`/video/how-it-works-${shape}.jpg`}
              width={SIZE[shape][0]}
              height={SIZE[shape][1]}
              controls
              playsInline
              tabIndex={0}
              aria-label="A three-minute video about how an Overtime League works"
              className="block h-auto w-full"
            />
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
