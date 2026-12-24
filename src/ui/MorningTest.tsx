import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeMornings, scoreMornings, type Item, type Reply } from '../core/morning.ts'
import { play } from '../core/sound.ts'
import { Bar } from './Bar.tsx'

const LOOK_MS = 1700
const WRONG: Record<Item, string> = { stove: 'The stove was still on', tap: 'The tap was running', lamp: 'The light was on', door: 'The door was open' }
/** Where each thing is in the pictures, in percent. Both sets come out of studio/art.py, which prints these numbers. */
const SPOT: Record<'w' | 't', Record<Item, [x: number, y: number]>> = {
  w: { stove: [78.9, 70.2], tap: [61.5, 57.7], lamp: [52.7, 35.7], door: [43.9, 47.5] },
  t: { stove: [80.2, 57.8], tap: [57.8, 52.1], lamp: [43.2, 39.6], door: [27.2, 46.4] },
}
const shape = () => (window.innerWidth / window.innerHeight < 0.95 ? 't' : 'w')
const picture = (kind: 'w' | 't', day: number, wrong?: Item) => `/test/${kind}/${String(day + 1).padStart(2, '0')}${wrong ? `-${wrong}` : ''}.webp`

export function MorningTest() {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6)), mornings = useMemo(() => makeMornings(seed), [seed])
  const [day, setDay] = useState(-1), [replies, setReplies] = useState<Reply[]>([]), [ready, setReady] = useState(0), since = useRef(0)
  const done = day >= mornings.length, [kind] = useState<'w' | 't'>(shape)
  const pictures = useMemo(() => mornings.map((m, i) => picture(kind, i, (Object.keys(m) as Item[]).find((k) => m[k] === 'unsafe'))), [mornings, kind])

  // Every picture is loaded before the first morning, so none of them flashes in late.
  useEffect(() => {
    let gone = false; setReady(0)
    for (const src of pictures) { const im = new Image(); im.src = src; void im.decode().catch(() => undefined).then(() => { if (!gone) setReady((n) => n + 1) }) }
    return () => { gone = true }
  }, [pictures])

  const answer = useCallback((a: Reply['answer']) => { setReplies((r) => [...r, { answer: a, ms: performance.now() - since.current }]); setDay((d) => d + 1) }, [])
  useEffect(() => {
    if (day < 0 || done) return
    since.current = performance.now()
    const timer = window.setTimeout(() => answer('go'), LOOK_MS)
    const key = (e: KeyboardEvent) => { if (e.repeat) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); answer('go') } if (e.key === 's' || e.key === 'S') answer('stop') }
    window.addEventListener('keydown', key)
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', key) }
  }, [day, done, answer])

  if (day < 0) {
    const loaded = ready >= pictures.length
    return (
      <main className="gate">
        <Bar />
        <div className="gate-pic"><img src="/art/gate-test.webp" alt="A hallway kitchen: a stove, a tap, a lamp and a front door. All of it is off and shut." /></div>
        <div className="gate-words">
          <h1>Fourteen mornings</h1>
          <p>You’re leaving for work. Glance down the hallway and go. Press Stop only if something has been left on or open.</p>
          <p>Each morning lasts less than two seconds, because that’s about what we give it.<span className="keys"> On a keyboard, Space goes and S stops.</span></p>
          <div className="gate-go"><button className="btn" disabled={!loaded} onClick={() => setDay(0)}>{loaded ? 'Start the first morning' : `Loading the mornings, ${ready} of ${pictures.length}`}</button></div>
        </div>
      </main>
    )
  }
  if (done) {
    const r = scoreMornings(mornings, replies)
    return <Verdict key={seed} {...r} kind={kind} src={pictures[r.day - 1]!} onAgain={() => { setSeed((s) => s + 1); setReplies([]); setDay(-1) }} />
  }
  return (
    <main className="test">
      <div className="test-pic"><h1 className="test-day">Morning {day + 1}</h1><img src={pictures[day]} alt={`The hallway on morning ${day + 1}`} /></div>
      <div>
        <div className="test-fuse" key={day}><span style={{ animationDuration: `${LOOK_MS}ms` }} /></div>
        <div className="test-keys"><button className="halt-key" onClick={() => answer('stop')}>Stop</button><button className="go-key" onClick={() => answer('go')}>All good, go</button></div>
      </div>
    </main>
  )
}

function Verdict({ caught, day, item, falseAlarms, kind, src, onAgain }: ReturnType<typeof scoreMornings> & { kind: 'w' | 't'; src: string; onAgain: () => void }) {
  useEffect(() => play(caught ? 'stamp' : 'stop'), [caught])
  const [x, y] = SPOT[kind][item]
  return (
    <main className="found">
      <Bar />
      <div className="page verdict">
        <div className={`verdict-pic ${kind}`}><img src={src} alt={`Morning ${day}. ${WRONG[item]}.`} /><i style={{ left: `${x}%`, top: `${y}%` }} /></div>
        <div className="verdict-words">
          <h1>{caught ? `You caught it on morning\u00a0${day}` : `Morning\u00a0${day}. ${WRONG[item]}.`}</h1>
          <p>{caught ? `${WRONG[item]}. You spotted it in a test, wide awake${falseAlarms ? `, with ${falseAlarms} false ${falseAlarms === 1 ? 'alarm' : 'alarms'}` : ''}. Now picture a year of half-asleep mornings.` : 'You said go. When things are nearly always fine, we stop really looking.'}</p>
          <p>Researchers found the same thing with bag searches. When problems are rare, people often miss the one that finally appears (<a href="https://doi.org/10.1038/435439a">Nature, 2005</a>).</p>
          <a className="btn" href="#/practice">Try the railway way</a>
          <button className="link" onClick={onAgain}>Try another fourteen</button>
        </div>
      </div>
    </main>
  )
}
