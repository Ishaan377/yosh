import { useState } from 'react'
import type { OwnLine as Written } from '../../api/_line.ts'
import { lineFrom } from '../core/ownLine.ts'
import type { Line, Station } from '../core/stations.ts'
import { saveOwnLine } from '../core/store.ts'
import { Route } from './Route.tsx'

const IDEAS = ['Closing the chemistry lab', 'Going to bed', 'Packing for a flight', 'Parking the car']

/** Shown on wide screens until you have a line of your own. The AI wrote this one for "Closing the chemistry lab". */
const EXAMPLE = ['Gas tap shut', 'Water tap off', 'Fume hood closed', 'Chemical bottle capped'].map((call): Station => ({ id: call, name: call, call, claim: '', objects: [], safe: [], unsafe: [], says: { safe: [], unsafe: [] } }))

/** Type a worry, and the AI writes a line for it. The checking stays with the person. */
export function OwnLine({ line, onLine, onStart }: { line: Line | null; onLine: (l: Line | null) => void; onStart: () => void }) {
  const [wish, setWish] = useState('')
  const [state, setState] = useState<'idle' | 'writing' | 'failed'>('idle')

  const write = async (text: string) => {
    if (text.trim().length < 3) return
    setState('writing')
    try {
      const res = await fetch('/api/line', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wish: text }), signal: AbortSignal.timeout(25_000) })
      if (!res.ok) throw new Error(String(res.status))
      const made = lineFrom((await res.json()) as Written)
      saveOwnLine(made); onLine(made); setState('idle')
    } catch { setState('failed') }
  }

  return (
    <section className="own">
      <div className="own-ask">
        <h2>A different worry?</h2>
        <p>Say it in your own words. The AI writes the stops, and you do the checking.</p>
        <form className="name-it" onSubmit={(e) => { e.preventDefault(); void write(wish) }}>
          <label htmlFor="wish">What do you want to be sure of?</label>
          <input id="wish" value={wish} onChange={(e) => setWish(e.target.value)} maxLength={160} autoComplete="off" placeholder={IDEAS[0]} />
          <button className="big" disabled={state === 'writing'}>{state === 'writing' ? 'Writing…' : 'Write my line'}</button>
        </form>
        <ul className="ideas">{IDEAS.map((i) => <li key={i}><button disabled={state === 'writing'} onClick={() => { setWish(i); void write(i) }}>{i}</button></li>)}</ul>
        {state === 'failed' && <p className="problem" role="alert">That one didn’t work. Try again in a minute, or use other words.</p>}
      </div>
      {!line && (
        <div className="own-line example" aria-hidden="true">
          <h3>“Closing the chemistry lab” becomes:</h3>
          <Route stations={EXAMPLE} />
        </div>
      )}
      {line && (
        <div className="own-line" aria-live="polite">
          <h3>{line.name}</h3>
          <Route stations={line.stations} />
          {line.stations.some((s) => s.camera === 'no') && <p>The AI says a photo can’t show every stop here. Those rest on you, and no photo is sent.</p>}
          <button className="big" onClick={onStart}>Start this line</button>
          <button className="text" onClick={() => { saveOwnLine(null); onLine(null) }}>Remove it</button>
        </div>
      )}
    </section>
  )
}
