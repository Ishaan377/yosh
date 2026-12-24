import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Hall } from '../art/Hall.tsx'
import { Shingo } from '../art/Shingo.tsx'
import { makeMornings, scoreMornings, type Item, type Reply } from '../core/morning.ts'
import { play } from '../core/sound.ts'
import { BackIcon } from './icons.tsx'

const LOOK_MS = 1700
const WRONG: Record<Item, string> = { stove: 'The stove was still on', tap: 'The tap was running', lamp: 'The light was on', door: 'The door was open' }
/** Where each thing sits in the hallway picture, in percent. */
const SPOT: Record<Item, [x: number, y: number]> = { stove: [13, 51], tap: [38, 50], lamp: [63, 20], door: [84, 58] }

export function MorningTest({ onBack, onPractice }: { onBack: () => void; onPractice: () => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6))
  const mornings = useMemo(() => makeMornings(seed), [seed])
  const [day, setDay] = useState(-1)
  const [replies, setReplies] = useState<Reply[]>([])
  const since = useRef(0)
  const done = day >= mornings.length

  const answer = useCallback((a: Reply['answer']) => {
    setReplies((r) => [...r, { answer: a, ms: performance.now() - since.current }])
    setDay((d) => d + 1)
  }, [])

  useEffect(() => {
    if (day < 0 || done) return
    since.current = performance.now()
    const timer = window.setTimeout(() => answer('go'), LOOK_MS)
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); answer('go') }
      if (e.key === 's' || e.key === 'S') answer('stop')
    }
    window.addEventListener('keydown', key)
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', key) }
  }, [day, done, answer])

  if (day < 0)
    return (
      <main className="page before">
        <button className="back" onClick={onBack}><BackIcon />Back</button>
        <Shingo pose="point" className="before-shingo" />
        <h1>Fourteen mornings</h1>
        <p className="lead">You’re leaving for work. Glance down the hallway and go. Press Stop only if something has been left on or open.</p>
        <p>Each morning lasts less than two seconds, because that’s about what we give it.</p>
        <button className="big" onClick={() => setDay(0)}>Start the first morning</button>
        <p className="keys">On a keyboard: Space to go, S to stop.</p>
      </main>
    )

  if (done) {
    const r = scoreMornings(mornings, replies)
    return <Result key={seed} {...r} hall={<Hall day={r.day - 1} morning={mornings[r.day - 1]!} />} onPractice={onPractice} onBack={onBack}
      onAgain={() => { setSeed((s) => s + 1); setReplies([]); setDay(0) }} />
  }

  return (
    <main className="page morning">
      <p className="morning-day" aria-live="off">Morning {day + 1} of {mornings.length}</p>
      <div className="hall-frame"><Hall day={day} morning={mornings[day]!} /></div>
      <div className="fuse" key={day}><span style={{ animationDuration: `${LOOK_MS}ms` }} /></div>
      <div className="morning-buttons">
        <button className="stop" onClick={() => answer('stop')}>Stop</button>
        <button className="big" onClick={() => answer('go')}>All good, go</button>
      </div>
    </main>
  )
}

function Result({ caught, day, item, falseAlarms, hall, onPractice, onBack, onAgain }: ReturnType<typeof scoreMornings> & { hall: React.ReactNode; onPractice: () => void; onBack: () => void; onAgain: () => void }) {
  useEffect(() => play(caught ? 'stamp' : 'stop'), [caught])
  const [x, y] = SPOT[item]
  return (
    <main className="page morning result">
      <h1>{caught ? `You caught it on morning ${day}` : `Morning ${day}. ${WRONG[item]}.`}</h1>
      <div className="hall-frame">{hall}<span className="found" style={{ left: `${x}%`, top: `${y}%` }} /></div>
      <p className="lead">{caught
        ? `${WRONG[item]}. You spotted it, in a test, wide awake${falseAlarms ? `, with ${falseAlarms} false ${falseAlarms === 1 ? 'alarm' : 'alarms'}` : ''}. Now picture a year of half-asleep mornings.`
        : 'You said go. When things are nearly always fine, we stop really looking.'}</p>
      <p>Researchers found the same thing with bag searches: when problems are rare, people often miss them when one finally appears. <a href="https://doi.org/10.1038/435439a">Nature, 2005</a></p>
      <button className="big" onClick={onPractice}>Do it the railway way</button>
      <button className="text" onClick={onAgain}>Try another fortnight</button>
      <button className="text" onClick={onBack}>Home</button>
    </main>
  )
}
