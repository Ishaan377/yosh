import { useEffect } from 'react'
import type { Run } from '../core/ticket.ts'
import { Bar } from './Bar.tsx'
import { clock, Stamp } from './Stamp.tsx'

/** The end of a line: the front door opens, and here is a card ticket with every stamp on it. */
export function Done({ run, sample }: { run: Run; sample: boolean }) {
  const alone = run.stamps.filter((s) => !s.agreed).length
  // The front page shows this picture next, so it is fetched now.
  useEffect(() => { new Image().src = `/ride/clear-${window.matchMedia('(max-aspect-ratio: 95/100)').matches ? 'tall' : 'wide'}.webp` }, [])
  return (
    <main className="arrival">
      <picture><source media="(max-aspect-ratio: 95/100)" srcSet="/ride/arrive-tall.webp" /><img src="/ride/arrive-wide.webp" alt="The red front door swings open, and daylight falls into the hallway." /></picture>
      <Bar />
      <div className="arrive">
        <div className="arrive-words">
          <h1>All clear. Off you go.</h1>
          <p>{alone === 0 ? 'You checked everything, and the camera agreed each time.' : `You checked everything. The camera couldn’t confirm ${alone === 1 ? 'one of them' : `${alone} of them`}, so ${alone === 1 ? 'that one rests' : 'those rest'} on your word.`}</p>
          <p>{sample ? 'This was a sample, so nothing was saved. Your own home takes about twenty seconds.' : 'If you wonder about it later, open Yosh. The answer will be the first thing you see.'}</p>
        </div>
        <section className="ticket prints" aria-label="Your ticket">
          <div className="ticket-top"><span>Yosh</span><span>{new Date(run.startedAt).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
          <h2>{run.line}</h2>
          <ol>{run.stamps.map((s) => <li key={s.at}><div><strong>{s.call}</strong><span>{clock(s.at)}, {s.agreed ? 'camera agreed' : 'on my word'}</span></div><Stamp call={s.call} at={s.at} agreed={s.agreed} /></li>)}</ol>
        </section>
        <div className="gate-go">{sample ? <a className="btn" href="#/run">Check my home</a> : <a className="btn" href="#/">Done</a>}</div>
      </div>
    </main>
  )
}
