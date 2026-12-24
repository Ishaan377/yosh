import { useEffect, useRef, useState, type ReactNode } from 'react'
import { captionAt, loadOrder, nearest, pictureAt, PICTURES, SCREENS, scrollTo, STOPS } from '../core/ride.ts'
import { Signal } from './StationSign.tsx'

/** Four stops on the way out, and what Yosh does at each of them. */
const WORDS = [
  { name: 'Stove', call: 'Stove off!', text: 'You point with one finger. A small AI model that we trained finds it, on your phone.' },
  { name: 'Tap', call: 'Tap off!', text: 'You say it out loud. Your phone listens for the right words, and for the dangerous opposite.' },
  { name: 'Lights', call: 'Lights off!', text: 'A second AI looks at one photo of the exact spot, and tells you what it sees.' },
  { name: 'Door', call: 'Door locked!', text: 'If it sees a flame or an open door, it stops you. It can never say yes for you.' },
]
const file = (tall: boolean, i: number) => `/ride/${tall ? 't' : 'w'}/${String(i).padStart(3, '0')}.webp`
const isTall = () => window.innerWidth / window.innerHeight < 0.95

/** Some people ask their device for less motion, others for less data. Both get four still pictures instead of the ride. */
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** Draws the rendered hallway on one canvas and moves through it as the page scrolls. The page itself scrolls normally. */
export function Ride({ bar, opening }: { bar: ReactNode; opening: ReactNode }) {
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), map = useRef<HTMLOListElement>(null)
  const [at, setAt] = useState<{ stop: number; done: boolean } | null>(null), [moving, setMoving] = useState(false)
  const words = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null)
  const [still] = useState(calm)

  useEffect(() => {
    if (still) return
    const pen = canvas.current!.getContext('2d', { alpha: false })!, tall = isTall(), pics: (HTMLImageElement | undefined)[] = []
    let gone = false, shown = 0, drawn = -1, raf = 0, queue: number[] = [], loading = 0
    const fit = () => { const c = canvas.current!, k = Math.min(window.devicePixelRatio, tall ? 2 : 1.5); c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); drawn = -1; wake() }
    const more = () => {
      while (!gone && loading < 6 && queue.length) {
        const i = queue.shift()!, im = new Image(); loading++; im.decoding = 'async'
        im.onload = () => { pics[i] = im; loading--; if (Math.abs(i - shown) < 9) wake(); more() }
        im.onerror = () => { loading--; more() }
        im.src = file(tall, i)
      }
    }
    const draw = () => {
      raf = 0
      const t = track.current; if (!t || gone) return
      const room = t.offsetHeight - window.innerHeight, want = pictureAt((window.scrollY - t.offsetTop) / room), before = shown
      shown = Math.abs(want - shown) < 0.03 ? want : shown + (want - shown) * 0.24 // the train has some weight
      const i = nearest((n) => Boolean(pics[n]), shown, PICTURES)
      if (i >= 0 && i !== drawn) {
        const im = pics[i]!, { width: W, height: H } = canvas.current!, k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k
        pen.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); drawn = i
        canvas.current!.style.opacity = shown > 0.4 ? '1' : '0'
      }
      const c = captionAt(shown)
      setAt((old) => (old?.stop === c?.stop && old?.done === c?.done ? old : c && { stop: c.stop, done: c.done })); setMoving(shown > 1.5)
      if (words.current) { words.current.style.opacity = String(c?.shown ?? 0); words.current.style.transform = `translateY(${(1 - (c?.shown ?? 0)) * 26}px)` }
      if (front.current) { const f = Math.max(0, 1 - shown / 7); front.current.style.opacity = String(f); front.current.style.visibility = f < 0.02 ? 'hidden' : 'visible' }
      map.current?.childNodes.forEach((li, n) => { const from = n ? STOPS[n - 1]!.done : 0; (li as HTMLElement).style.setProperty('--done', String(Math.min(1, Math.max(0, (shown - from) / (STOPS[n]!.done - from))))) })
      if (shown !== before || shown !== want) wake()
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(draw) }
    const begin = () => { queue = loadOrder(PICTURES); more() }
    fit(); window.addEventListener('scroll', wake, { passive: true }); window.addEventListener('resize', fit)
    const timer = window.setTimeout(begin, document.readyState === 'complete' ? 60 : 700)
    return () => { gone = true; window.clearTimeout(timer); cancelAnimationFrame(raf); window.removeEventListener('scroll', wake); window.removeEventListener('resize', fit) }
  }, [still])

  const go = (i: number) => { const t = track.current!; window.scrollTo({ top: t.offsetTop + scrollTo(i) * (t.offsetHeight - window.innerHeight), behavior: 'smooth' }) }
  const first = (
    <picture>
      <source media="(max-aspect-ratio: 95/100)" srcSet="/ride/first-tall.webp" />
      <img src="/ride/first-wide.webp" alt="A hallway kitchen in morning light, with railway track set into the floor. A white-gloved hand points at a burning gas stove. The track runs on to a red front door." fetchPriority="high" />
    </picture>
  )

  if (still)
    return (
      <>
        <section className="ride"><div className="ride-stage" style={{ position: 'relative' }}>{first}<div className="ride-shade" />{bar}<div className="opening">{opening}</div></div></section>
        <div className="stills on-dark">{WORDS.map((w, i) => <figure key={w.call}><img src={file(isTall(), STOPS[i]!.done + 3)} alt="" loading="lazy" /><div className="ride-shade" /><figcaption className="stop-words" style={{ marginLeft: 'var(--edge)', left: 0 }}><h2><Signal light="green" />{w.call}</h2><p>{w.text}</p></figcaption></figure>)}</div>
      </>
    )
  const word = at ? WORDS[at.stop]! : null
  return (
    <section className="ride" ref={track} style={{ height: `${(SCREENS + 1) * 100}svh` }}>
      <div className={`ride-stage${moving ? ' moving' : ''}${at ? ' at-stop' : ''}`}>
        {first}
        <canvas ref={canvas} style={{ opacity: 0 }} aria-hidden="true" />
        <div className="ride-shade" />
        {bar}
        <div className="opening" ref={front}>{opening}</div>
        <div className="stop-words" ref={words} style={{ opacity: 0 }} aria-hidden="true">{word && <><h2><Signal light={at!.done ? 'green' : 'red'} />{word.call}</h2><p>{word.text}</p></>}</div>
        <ol className="ride-map on-dark" ref={map} aria-label="The four stops, and what happens at each">
          {WORDS.map((w, i) => <li key={w.name}><button onClick={() => go(i)}>{w.name}<span className="sr">. {w.call} {w.text}</span></button></li>)}
        </ol>
      </div>
    </section>
  )
}
