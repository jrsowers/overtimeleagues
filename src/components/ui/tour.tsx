'use client'
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Pointer } from 'lucide-react'

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}
const PAD = 6,
  GAP = 12,
  EDGE = 8,
  GLIDE = 380
const seen = (e: Element) => e.getClientRects().length > 0
const find = (names: string[]) =>
  names.flatMap((n) => [...document.querySelectorAll<HTMLElement>(`[data-tour~="${n}"]`)]).filter(seen)
const around = (els: Element[], pad = PAD): Box | null => {
  if (!els.length) return null
  // A window over the page gets no margin, or the page behind it would show.
  if (els[0].matches('dialog')) pad = 0
  const r = els.map((e) => e.getBoundingClientRect())
  return {
    left: Math.min(...r.map((x) => x.left)) - pad,
    top: Math.min(...r.map((x) => x.top)) - pad,
    right: Math.max(...r.map((x) => x.right)) + pad,
    bottom: Math.max(...r.map((x) => x.bottom)) + pad,
  }
}
/** What's really visible: on a phone the keyboard covers part of the page. */
const screen = () => {
  const v = window.visualViewport
  return {
    left: v?.offsetLeft ?? 0,
    top: v?.offsetTop ?? 0,
    width: v?.width ?? window.innerWidth,
    height: v?.height ?? window.innerHeight,
  }
}
/** The bars pinned to the top and bottom of the page, which the lit area stays between unless it's inside one. */
const edges = (els: Element[]) => {
  const s = screen(),
    out = { top: s.top, bottom: s.top + s.height }
  // A window opens over the bars.
  if (els[0]?.matches('dialog')) return out
  for (const bar of document.querySelectorAll('[data-tour-edge]')) {
    if (!seen(bar) || els.some((e) => bar.contains(e))) continue
    const r = bar.getBoundingClientRect()
    if (bar.getAttribute('data-tour-edge') === 'top') out.top = Math.max(out.top, r.bottom)
    else out.bottom = Math.min(out.bottom, r.top)
  }
  return out
}
/** How much of the page a phone's or tablet's keyboard is covering. */
const keyboard = (s: ReturnType<typeof screen>) => {
  const hidden = window.innerHeight - s.height
  return hidden > 80 ? hidden : 0
}
/** Small screens get the card along the bottom, or along the top when that's where the lit part is. */
const docks = (s: ReturnType<typeof screen>) => s.width < 768 || s.height < 520 || keyboard(s) > 0
const TYPED = 'input:not([type=checkbox]), textarea'

/**
 * One step of a guided tour: the page goes dark except for the part being
 * taught, and a card beside it says what to do. The lit part stays live when
 * `open`, so people learn by using the real thing.
 */
export function TourStop({
  id,
  at = [],
  open,
  dock = 'bottom',
  label,
  image,
  aside,
  task,
  count,
  onBack,
  onNext,
  onEnd,
  actions,
  children,
}: {
  id: string
  /** The `data-tour` names to light up. */ at?: string[]
  open: boolean
  dock?: 'top' | 'bottom'
  label: string
  image: string
  aside?: string | null
  task?: string
  count: [number, number]
  onBack?: () => void
  onNext?: () => void
  onEnd: () => void
  /** Replaces the arrows, on the first and last steps. */ actions?: React.ReactNode
  children: React.ReactNode
}) {
  const card = useRef<HTMLDivElement>(null),
    ring = useRef<HTMLDivElement>(null),
    point = useRef<HTMLSpanElement>(null),
    walls = useRef<(HTMLDivElement | null)[]>([]),
    drawn = useRef<Box | null>(null),
    names = at.join(' ')

  // Follows the page every frame, so scrolling, a keyboard or a list changing length never leaves it behind.
  useLayoutEffect(() => {
    const from = drawn.current,
      began = performance.now(),
      still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const c = card.current
      if (!c || !ring.current) return
      const s = screen()
      // With a phone's keyboard up, only the instruction fits.
      c.dataset.mini = String((s.height < 520 || keyboard(s) > 0) && Boolean(document.activeElement?.matches(TYPED)))
      const els = find(names.split(' ')),
        edge = edges(els),
        small = docks(s),
        w = c.offsetWidth,
        h = c.offsetHeight,
        full = around(els)
      document.documentElement.style.setProperty('--tour-card', small ? `${h}px` : '0px')
      // Room to scroll the end of the page clear of the card, and of a keyboard.
      const spare = `${(small ? h + 24 : 0) + keyboard(s)}px`
      if (document.body.style.paddingBottom !== spare) document.body.style.paddingBottom = spare
      const place = (x: number, y: number, side = '') => {
        c.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
        c.dataset.side = side
      }
      const area: Box = { left: s.left, right: s.left + s.width, top: edge.top, bottom: edge.bottom }
      if (small && full) {
        if (dock === 'top') area.top = Math.max(area.top, s.top + EDGE + h + EDGE)
        else area.bottom = Math.min(area.bottom, s.top + s.height - h - EDGE * 2)
      }
      // No target, or it's scrolled away: everything goes dark.
      const middle = { x: s.left + s.width / 2, y: s.top + s.height / 2 }
      let box: Box = { left: middle.x, right: middle.x, top: middle.y, bottom: middle.y }
      if (full) {
        const cut = {
          left: Math.max(full.left, area.left + 2),
          right: Math.min(full.right, area.right - 2),
          top: Math.max(full.top, area.top + 2),
          bottom: Math.min(full.bottom, area.bottom - 2),
        }
        if (cut.bottom > cut.top && cut.right > cut.left) box = cut
      }
      const lit = box.right > box.left
      if (from && !still) {
        const t = Math.min(1, (performance.now() - began) / GLIDE),
          k = 1 - (1 - t) ** 3
        box = {
          left: from.left + (box.left - from.left) * k,
          top: from.top + (box.top - from.top) * k,
          right: from.right + (box.right - from.right) * k,
          bottom: from.bottom + (box.bottom - from.bottom) * k,
        }
      }
      drawn.current = box
      Object.assign(ring.current.style, {
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.right - box.left}px`,
        height: `${box.bottom - box.top}px`,
      })
      ring.current.dataset.lit = String(lit)
      const vw = document.documentElement.clientWidth,
        vh = window.innerHeight
      ;[
        [0, 0, vw, box.top],
        [0, box.bottom, vw, vh - box.bottom],
        [0, box.top, box.left, box.bottom - box.top],
        [box.right, box.top, vw - box.right, box.bottom - box.top],
        // Over the lit part itself, when it's only for looking at.
        [box.left, box.top, box.right - box.left, box.bottom - box.top],
      ].forEach(([x, y, width, height], i) => {
        const wall = walls.current[i]
        if (wall)
          Object.assign(wall.style, {
            left: `${x}px`,
            top: `${y}px`,
            width: `${Math.max(0, width)}px`,
            height: `${Math.max(0, height)}px`,
          })
      })
      const clampX = (x: number) => Math.min(Math.max(x, s.left + EDGE), s.left + s.width - w - EDGE),
        clampY = (y: number) => Math.min(Math.max(y, s.top + EDGE), s.top + s.height - h - EDGE)
      if (!full) return place(middle.x - w / 2, clampY(middle.y - h / 2))
      if (small) return place(middle.x - w / 2, dock === 'top' ? s.top + EDGE : s.top + s.height - h - EDGE)
      const cx = (box.left + box.right) / 2,
        cy = (box.top + box.bottom) / 2,
        // Beside something tall, the card sits near its top, where people start reading.
        beside = clampY(box.bottom - box.top > h * 1.5 ? box.top + 12 : cy - h / 2),
        over = clampX(cx - w / 2)
      if (box.right + GAP + w + EDGE <= s.left + s.width) place(box.right + GAP, beside, 'left')
      else if (box.left - GAP - w - EDGE >= s.left) place(box.left - GAP - w, beside, 'right')
      else if (box.bottom + GAP + h + EDGE <= s.top + s.height) place(over, box.bottom + GAP, 'top')
      else if (box.top - GAP - h - EDGE >= s.top) place(over, box.top - GAP - h, 'bottom')
      else place(s.left + s.width - w - EDGE, clampY(s.top + s.height), '')
      // The arrow aims at the lit part, wherever the card had to go.
      if (point.current) {
        const [x, y] = [over, beside]
        point.current.style.left = `${Math.min(Math.max(cx - x, 24), w - 24)}px`
        point.current.style.top = `${Math.min(Math.max(Math.min(cy, box.top + 60) - y, 24), h - 24)}px`
      }
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [id, names, dock])
  useEffect(
    () => () => {
      document.body.style.removeProperty('padding-bottom')
      document.documentElement.style.removeProperty('--tour-card')
    },
    [],
  )

  // Brings the lit part into view, then hands the focus to the card so it's read out.
  useEffect(() => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    card.current?.focus({ preventScroll: true })
    const show = (changed = false) => {
      const els = find(names.split(' ')),
        c = card.current
      let full = around(els, 0)
      // Bars and windows stay put, so there's nothing to scroll to.
      if (!full || !c || els.some((e) => e.closest('[data-tour-edge], dialog'))) return
      const s = screen(),
        edge = edges(els),
        h = c.offsetHeight + EDGE * 2,
        small = docks(s),
        top = edge.top + (small && dock === 'top' ? h : 0),
        bottom = edge.bottom - (small && dock === 'bottom' ? Math.max(0, h - (s.top + s.height - edge.bottom)) : 0),
        room = bottom - top
      // Not everything fits, but what just changed does, like the one name a search found.
      const last = changed && around(els.slice(-1), 0)
      if (last && full.bottom - full.top > room && last.bottom - last.top <= room) full = last
      const tall = full.bottom - full.top
      // On a wide page the card needs room under or over anything as wide as the page.
      const wide = !small && full.right - full.left > s.width - c.offsetWidth * 2
      if (full.top >= top - 1 && full.bottom <= bottom - (wide ? h : 0) + 1) return
      if (tall > room && full.top >= top - 1 && full.top - top < PAD * 4) return
      window.scrollBy({
        top: tall < room * 0.6 && !wide ? full.top - top - (room - tall) / 2 : full.top - top - PAD * 2,
        behavior: smooth ? 'smooth' : 'instant',
      })
    }
    show()
    // A keyboard on its way down changes how much there is to work with.
    let again = window.setTimeout(() => show(), 700)
    // So does a list that shrinks to one name while someone types.
    let first = true
    const soon = () => {
        if (first) {
          first = false
          return
        }
        window.clearTimeout(again)
        again = window.setTimeout(() => show(true), 350)
      },
      watch = new ResizeObserver(soon)
    find(names.split(' ')).forEach((e) => watch.observe(e))
    window.visualViewport?.addEventListener('resize', soon)
    return () => {
      window.clearTimeout(again)
      window.visualViewport?.removeEventListener('resize', soon)
      watch.disconnect()
    }
  }, [id, names, dock])

  const end = useEffectEvent(onEnd),
    turn = useEffectEvent((by: 1 | -1) => (by > 0 ? onNext?.() : onBack?.()))
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.matches(`${TYPED}, select`)
      if (e.key === 'Escape') {
        e.preventDefault()
        end()
      } else if (e.key === 'ArrowRight' && !typing) turn(1)
      else if (e.key === 'ArrowLeft' && !typing) turn(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [])
  // Tab goes around the card and the lit part, and nowhere else.
  useEffect(() => {
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !card.current) return
      const stops = [card.current, ...(open ? find(names.split(' ')) : [])]
        .flatMap((r) => [
          ...(r.matches('button, a[href], input') ? [r] : []),
          ...r.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea'),
        ])
        .filter((x) => seen(x) && !x.matches(':disabled'))
      if (!stops.length) return
      e.preventDefault()
      const i = stops.indexOf(document.activeElement as HTMLElement),
        n = i < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length
      stops[n].focus()
    }
    document.addEventListener('keydown', onTab)
    return () => document.removeEventListener('keydown', onTab)
  }, [names, open])
  const bump = () => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      card.current?.firstElementChild?.animate(
        { translate: ['0', '-7px', '6px', '-4px', '0'] },
        { duration: 320, easing: 'ease-out' },
      )
  }

  return createPortal(
    <div className="fixed inset-0 z-[90]" style={{ pointerEvents: 'none' }}>
      <div ref={ring} className={`tour-ring ${open ? 'tour-ring-live' : ''}`} aria-hidden />
      {[0, 1, 2, 3, ...(open ? [] : [4])].map((i) => (
        <div
          key={i}
          ref={(e) => {
            walls.current[i] = e
          }}
          aria-hidden
          onClick={bump}
          className="pointer-events-auto fixed"
        />
      ))}
      <div
        ref={card}
        role="dialog"
        aria-label={label}
        aria-describedby="tour-words"
        tabIndex={-1}
        className="tour-card pointer-events-auto fixed left-0 top-0 outline-none"
      >
        <div className="relative rounded-2xl bg-[#0c1a35] p-3.5 text-[#f5f8fd] shadow-[0_10px_40px_rgba(0,0,0,.5)] ring-1 ring-white/20">
          <span ref={point} aria-hidden className="tour-point" />
          <div className="tour-says flex items-start gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small local file at a fixed size */}
            <img src={image} alt="" width={64} height={64} className="tour-face" />
            <div id="tour-words" key={`${id}${aside ?? ''}`} className="tour-bubble scramble-pop" aria-live="polite">
              {aside && <strong className="mb-1 block text-[1.06em] font-extrabold">{aside}</strong>}
              {children}
              {task && <span className="sr-only"> {task}</span>}
            </div>
          </div>
          <div className="tour-foot">
            {task && (
              <p className="tour-task flex items-center gap-2 text-[15px] font-semibold leading-snug" aria-hidden>
                <Pointer size={18} className="shrink-0 text-[#ff9550]" />
                {task}
              </p>
            )}
            {actions ? (
              <div className="flex flex-wrap gap-2">{actions}</div>
            ) : (
              <div className="tour-turns flex flex-1 items-center gap-2">
                <button
                  type="button"
                  className="tour-arrow"
                  onClick={onBack}
                  disabled={!onBack}
                  aria-label="Previous step"
                >
                  <ArrowLeft size={20} aria-hidden />
                </button>
                <button type="button" className="tour-arrow tour-next" onClick={onNext} aria-label="Next step">
                  <ArrowRight size={20} aria-hidden />
                </button>
                <span className="ml-1 text-[13.5px] tnum text-[#c9d6ee]">
                  {count[0]} of {count[1]}
                </span>
                <button
                  type="button"
                  onClick={onEnd}
                  className="ml-auto min-h-11 rounded-md px-2 text-[13.5px] font-medium text-[#c9d6ee] underline hover:text-white"
                >
                  End Tour
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
