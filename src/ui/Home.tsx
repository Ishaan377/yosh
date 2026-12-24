import { useEffect, useRef, useState, type ReactNode } from 'react'
import { HOME_LINE } from '../core/stations.ts'
import { clearRuns, loadOwnLine, loadRuns, noteLook } from '../core/store.ts'
import { didI, shouldReassure, type Stamp as Mark } from '../core/ticket.ts'
import { Bar } from './Bar.tsx'
import { OwnEyes } from './OwnEyes.tsx'
import { OwnLine } from './OwnLine.tsx'
import { RESULTS as R } from './results.ts'
import { Ride } from './Ride.tsx'
import { clock } from './Stamp.tsx'
import { TrainToHome } from './TrainToHome.tsx'

export function Home() {
  const [runs, setRuns] = useState(() => loadRuns()), [own, setOwn] = useState(loadOwnLine)
  const now = Date.now(), done = [...HOME_LINE.stations, ...(own?.stations ?? [])].flatMap((s) => didI(runs, s.id, now) ?? [])
  return (
    <main>
      {done.length ? <Clear><Answers marks={done} onClear={() => { clearRuns(); setRuns([]) }} /></Clear> : <Ride bar={<Bar here="home" />} opening={<Question />} />}
      <Lines />
      <section className="part same-hand">
        <h2>The same hand, at home</h2>
        <p>Drag the lamp. On the left, a train driver points at a signal, as crews in Japan have done for about a century. On the right, it’s your hallway.</p>
        <TrainToHome />
      </section>
      <OwnLine line={own} onLine={setOwn} />
      <section className="mornings on-dark">
        <picture><source media="(max-aspect-ratio: 95/100)" srcSet="/test/teaser-tall.webp" /><img src="/test/teaser-wide.webp" alt="A hallway kitchen in the morning, seen on the way out. The tap has been left running." loading="lazy" /></picture>
        <div>
          <h2>Fourteen mornings</h2>
          <p>You’re leaving for work. Glance down the hallway and go. On one of the mornings, something has been left on or open.</p>
          <a className="btn plain-btn" href="#/test">Take the 30-second test</a>
        </div>
      </section>
      <section className="part finger">
        <h2>We had to teach it to see your finger</h2>
        <OwnEyes />
        <div className="score"><Dots name="Google’s hand tracker, on its most lenient setting" hit={R.point.stock} /><Dots name="Our own model, trained on 47,000 pictures of a 3D hand" hit={R.point.ours} /></div>
        <p>Each dot is a real photo of someone pointing, taken from their own eyes. A dark dot means the fingertip was found in the right place. Our model had never seen any of them. <a href="#/how">How it works, and what it gets wrong</a></p>
      </section>
      <footer className="foot on-dark">
        <p>Yosh is not a smoke alarm. It can’t smell gas or feel heat, and it can be wrong. The last look is always yours.</p>
        <p>Pointing and calling is a real habit of Japan’s railways, called shisa kanko. Its story is on <a href="https://www.nippon.com/en/japan-topics/g02575/">Nippon.com</a>. The hallway, the glove and the lamps were modelled and rendered for this project. Photos in the sample run: Dquai, Hannes Grobe, Dietmar Rabich and Ka23 13 (CC BY-SA 4.0), Stilfehler (CC0), from Wikimedia Commons.</p>
        <p>Made for SLAY HACKS 2026.</p>
      </footer>
    </main>
  )
}

/** The hallway once everything has been checked: nothing burning, every signal green. There is no ride for people who already know the way. */
function Clear({ children }: { children: ReactNode }) {
  return (
    <section className="ride clear"><div className="ride-stage">
      <picture><source media="(max-aspect-ratio: 95/100)" srcSet="/ride/clear-tall.webp" /><img src="/ride/clear-wide.webp" alt="The hallway kitchen with everything off and the front door shut. All four signals are green." /></picture>
      <div className="ride-shade" /><Bar here="home" /><div className="opening">{children}</div>
    </div></section>
  )
}

function Question() {
  return (
    <>
      <h1>Did you turn off the stove?</h1>
      <div className="opening-rest">
        <p className="lead">Japanese train crews point at every signal and say it out loud. <span className="extra">It sounds silly, and it cuts mistakes to about a sixth. </span>Yosh brings the habit home: you point and say it, and an AI checks the spot.</p>
        <div className="go"><a className="btn" href="#/run">Check my home</a><a className="link" href="#/sample">Watch a sample run</a></div>
      </div>
    </>
  )
}

/** For someone who has already checked today, the page opens with the answer instead of the question. */
function Answers({ marks, onClear }: { marks: Mark[]; onClear: () => void }) {
  const [open, setOpen] = useState<Mark | null>(null), [calm, setCalm] = useState(false), [sure, setSure] = useState(false)
  useEffect(() => { if (!sure) return; const t = window.setTimeout(() => setSure(false), 4000); return () => window.clearTimeout(t) }, [sure])
  return (
    <>
      <h1 className="sr">Yes, you checked today</h1>
      <ul className={`answers${marks.length > 4 ? ' many' : ''}`}>
        {marks.map((m) => <li key={m.station}><button aria-expanded={open?.station === m.station} onClick={() => { setOpen(open?.station === m.station ? null : m); setCalm(shouldReassure(noteLook(), Date.now())) }}>{m.call}? Yes, {clock(m.at)}.</button></li>)}
      </ul>
      <div className="opening-rest">
        {open && (
          <div className={`proof${open.photo ? '' : ' no-pic'}`}>
            {open.photo && <img src={open.photo} alt={`What the camera saw when you said “${open.call}”`} />}
            <p>You pointed at it and said “{open.call}” at {clock(open.at)}. {open.agreed ? `The camera agreed${open.seen ? `: ${open.seen}` : ''}.` : 'The camera couldn’t confirm it, so this one rests on your word.'}</p>
          </div>
        )}
        {calm && <p role="status">You’ve looked a few times this hour, and the answer hasn’t changed. If checking keeps taking over your day, it can help to talk to a doctor or someone you trust.</p>}
        <div className="go"><a className="btn" href="#/run">Check again</a><button className="link" onClick={() => (sure ? onClear() : setSure(true))}>{sure ? 'Tap again to delete it' : 'Delete today’s record'}</button></div>
      </div>
    </>
  )
}

const LINES = [
  { to: '#/run', name: 'Leaving home', what: 'Stove, tap, lights, door. About twenty seconds.' },
  { to: '#/practice', name: 'Point at anything', what: 'A cup, a shoe, the cat. See if it knows what you mean.' },
  { to: '#/sample', name: 'Watch a sample run', what: 'No camera needed. The real app works on a recording, and something is wrong.' },
]

/** The glove points at whichever line you are pointing at. */
function Lines() {
  const box = useRef<HTMLElement>(null), glove = useRef<HTMLImageElement>(null)
  const show = (li: HTMLElement | null) => { if (!li || !box.current || !glove.current) return; const a = li.getBoundingClientRect(), b = box.current.getBoundingClientRect(); glove.current.style.setProperty('--at', `${a.top - b.top + a.height / 2}px`) }
  return (
    <section className="part lines" ref={box}>
      <h2>Where are you going?</h2>
      <ul>{LINES.map((l, i) => <li key={l.to} ref={i ? undefined : (li) => { requestAnimationFrame(() => show(li)) }} onPointerEnter={(e) => show(e.currentTarget)} onFocus={(e) => show(e.currentTarget)}><a href={l.to}><strong>{l.name}</strong><span>{l.what}</span></a></li>)}</ul>
      <img className="pointer" ref={glove} src="/art/glove.webp" alt="" loading="lazy" />
    </section>
  )
}

function Dots({ name, hit }: { name: string; hit: number }) {
  return <div><h3>{name}: {hit} of {R.point.photos}</h3><div className="dots" aria-hidden="true">{Array.from({ length: R.point.photos }, (_, i) => <i key={i} className={i < hit ? 'hit' : ''} />)}</div></div>
}
