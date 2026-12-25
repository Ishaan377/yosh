import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { between, captionAt, closest, follow, LENGTH, loadOrder, mapAt, pictureAt, PICTURES, scrollTo, settled, STOPS } from '../core/ride.ts'

/** The story on the way to the front door: the habit, the doubt, where the idea comes from, and what Yosh does with it. */
const WORDS = [
  { name: 'Habit', title: 'You do it on autopilot', text: 'Stove, tap, lights, door. You’ve done it so often that your head is already somewhere else.' },
  { name: 'Doubt', title: 'Then you can’t remember', text: 'So you go back and check, and check again. In an experiment with a real stove, people who kept checking trusted their memory less, not more.' },
  { name: 'Idea', title: 'Train drivers have a trick', text: 'In Japan they point at every signal and say out loud what they see. It looks silly, but it wakes you up: mistakes fall to about a sixth.' },
  { name: 'Yosh', title: 'Yosh brings it home', text: 'You point at the door and say “Door locked!” An AI takes a second look. It can stop you, but it can never say yes for you.' },
]
const file = (tall: boolean, i: number) => `/ride/${tall ? 'tall' : 'wide'}/${String(i).padStart(3, '0')}.webp`
const isTall = () => window.innerWidth / window.innerHeight < 0.95

/** Some people ask their device for less motion, others for less data. Both get four still pictures instead of the ride. */
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Scrolls the page at a pace the ride can be enjoyed at. Any touch of the wheel, the screen or a key takes over at once. */
function glide(to: number) {
  const from = window.scrollY, way = to - from, ms = Math.min(5000, Math.max(700, Math.abs(way) * 1.2)), began = performance.now(), hands = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
  let frame = 0
  const stop = () => { cancelAnimationFrame(frame); for (const h of hands) window.removeEventListener(h, stop) }
  const step = (now: number) => {
    const k = clamp((now - began) / ms)
    window.scrollTo(0, from + way * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2))
    if (k < 1) frame = requestAnimationFrame(step); else stop()
  }
  for (const h of hands) window.addEventListener(h, stop, { passive: true })
  frame = requestAnimationFrame(step)
}

/** Draws the rendered hallway on one canvas and moves through it as the page scrolls. The page itself scrolls normally. */
export function Ride({ bar, opening }: { bar: ReactNode; opening: ReactNode }) {
  const track = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), map = useRef<HTMLOListElement>(null)
  const [at, setAt] = useState<number | null>(null), [moving, setMoving] = useState(false)
  const words = useRef<(HTMLDivElement | null)[]>([]), front = useRef<HTMLDivElement>(null)
  const [still] = useState(calm), [tall, setTall] = useState(isTall) // a phone that is turned sideways gets the other set of pictures

  useEffect(() => {
    if (still) return
    const pen = canvas.current!.getContext('2d', { alpha: false })!, pics: (HTMLImageElement | undefined)[] = [], have = (i: number) => Boolean(pics[i])
    const softness = window.matchMedia('(pointer: coarse)').matches ? 70 : 150 // a finger moves smoothly by itself, a mouse wheel jumps
    let gone = false, x = 0, last = 0, scrolled = 0, raf = 0, seen = '', queue: number[] = [], loading = 0, rough = 0
    const unpacked = new Set<number>()
    /** Position on the ride, from where the page is. */
    const wanted = () => { const t = track.current!, room = t.offsetHeight - stage.current!.offsetHeight; return clamp((window.scrollY - t.offsetTop) / room) * LENGTH }
    const fit = () => { if (isTall() !== tall) return setTall(!tall); const c = canvas.current!, k = Math.min(window.devicePixelRatio, tall ? 2 : 1.5); c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); seen = ''; wake() }
    const more = () => {
      while (!gone && loading < 8 && queue.length) {
        // A rough ride first. After that, whatever is closest to where we are.
        const i = queue.splice(rough > 0 ? 0 : closest(queue, pictureAt(x)), 1)[0]!, im = new Image(); loading++; rough--; im.decoding = 'async'
        im.onload = () => { pics[i] = im; loading--; if (Math.abs(i - pictureAt(x)) < 20) { seen = ''; wake() } more() }
        im.onerror = () => { loading--; more() }
        im.src = file(tall, i)
      }
    }
    const paint = (i: number, alpha: number) => {
      const im = pics[i]!, { width: W, height: H } = canvas.current!, k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k
      pen.globalAlpha = alpha; pen.drawImage(im, (W - w) / 2, (H - h) / 2, w, h)
    }
    const draw = (now: number) => {
      raf = 0
      if (!track.current || gone) return
      const want = wanted(), resting = now - scrolled > 110, goal = resting ? settled(want) : want, before = x
      x = Math.abs(goal - x) < 0.4 ? goal : follow(x, goal, last ? now - last : 16, softness); last = now
      const p = pictureAt(x), quick = Math.abs(p - pictureAt(before)) > 1.2, two = between(have, quick ? Math.round(p) : p, PICTURES)
      if (two) {
        const view = `${two.low} ${two.high} ${two.mix.toFixed(2)}`
        if (view !== seen) { paint(two.low, 1); if (two.mix > 0.02) paint(two.high, two.mix); seen = view; canvas.current!.style.opacity = x > 6 ? '1' : '0' }
        // The next few pictures are unpacked before they are needed, so that drawing them never holds up the page.
        const way = Math.sign(goal - before)
        if (unpacked.size > 60) unpacked.clear()
        if (way) for (let k = 2; k < 9; k++) { const n = Math.round(p) + way * k; if (pics[n] && !unpacked.has(n)) { unpacked.add(n); void pics[n].decode().catch(() => undefined) } }
      }
      const c = captionAt(x)
      setAt(c ? c.stop : null); setMoving(x > 90)
      // Never quite invisible: this way the browser prepares all four while the page is idle, and the ride doesn't stop for them.
      words.current.forEach((e, n) => { const o = c?.stop === n ? c.shown : 0; if (e) { e.style.opacity = String(Math.max(0.004, o)); e.style.transform = `translateY(${(1 - o) * 22}px)` } })
      if (front.current) { const f = 1 - clamp((x - 30) / 260); front.current.style.opacity = String(f); front.current.style.visibility = f < 0.02 ? 'hidden' : 'visible' }
      stage.current!.style.setProperty('--map', String(mapAt(x))); if (map.current) map.current.style.visibility = mapAt(x) ? '' : 'hidden'
      map.current?.childNodes.forEach((li, n) => { if (!STOPS[n]) return; const from = n ? STOPS[n - 1]!.done : 0; (li as HTMLElement).style.setProperty('--done', String(clamp((x - from) / (STOPS[n].done - from)))) })
      if (x !== goal || !resting) wake(); else last = 0
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(draw) }
    const moved = () => { scrolled = performance.now(); wake() }
    const begin = () => { queue = loadOrder(PICTURES); rough = 32; more() }
    x = settled(wanted()); fit(); window.addEventListener('scroll', moved, { passive: true }); window.addEventListener('resize', fit)
    const timer = window.setTimeout(begin, document.readyState === 'complete' ? 60 : 700)
    return () => { gone = true; window.clearTimeout(timer); cancelAnimationFrame(raf); window.removeEventListener('scroll', moved); window.removeEventListener('resize', fit) }
  }, [still, tall])

  const go = (i: number) => { const t = track.current!; glide(t.offsetTop + (scrollTo(i) / LENGTH) * (t.offsetHeight - stage.current!.offsetHeight)) }
  const skip = () => { const t = track.current!; window.scrollTo(0, t.offsetTop + t.offsetHeight) }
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
        <div className="stills on-dark">{WORDS.map((w, i) => <figure key={w.name}><img src={file(isTall(), Math.round(pictureAt(scrollTo(i))))} alt="" loading="lazy" /><div className="ride-shade" /><figcaption className="stop-words" style={{ marginLeft: 'var(--edge)', left: 0 }}><h2>{w.title}</h2><p>{w.text}</p></figcaption></figure>)}</div>
      </>
    )
  return (
    <section className="ride" ref={track} style={{ '--ride': `${LENGTH}px` } as CSSProperties}>
      <div className={`ride-stage${moving ? ' moving' : ''}${at !== null ? ' at-stop' : ''}`} ref={stage}>
        {first}
        <canvas ref={canvas} style={{ opacity: 0 }} aria-hidden="true" />
        <div className="ride-shade" />
        {bar}
        <div className="opening" ref={front}>{opening}</div>
        {WORDS.map((w, i) => <div key={w.name} className={`stop-words${at === i ? ' here' : ''}`} ref={(e) => { words.current[i] = e }} style={{ opacity: 0.004 }} aria-hidden="true"><h2>{w.title}</h2><p>{w.text}</p></div>)}
        <ol className="ride-map on-dark" ref={map} aria-label="The story of Yosh, in four parts">
          {WORDS.map((w, i) => <li key={w.name}><button onClick={() => go(i)}>{w.name}<span className="sr">. {w.title}. {w.text}</span></button></li>)}
          <li className="skip"><button onClick={skip}>Skip<span className="sr"> the ride</span></button></li>
        </ol>
      </div>
    </section>
  )
}
