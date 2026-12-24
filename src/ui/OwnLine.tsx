import { useState } from 'react'
import type { OwnLine as Written } from '../../api/_line.ts'
import { lineFrom } from '../core/ownLine.ts'
import type { Line } from '../core/stations.ts'
import { saveOwnLine } from '../core/store.ts'

const IDEAS = ['going to bed', 'packing for a flight', 'closing the café', 'parking the car']
/** What the AI really wrote for this, on 25 December 2026. */
const EXAMPLE = { wish: 'my toddler opens everything', calls: ['Cabinet lock engaged', 'Drawer latch closed', 'Toilet lid down', 'Oven door shut', 'Medicine bottle capped'] }

/** Type a worry, and the AI writes a line for it. The checking stays with the person. */
export function OwnLine({ line, onLine }: { line: Line | null; onLine: (l: Line | null) => void }) {
  const [wish, setWish] = useState(''), [state, setState] = useState<'idle' | 'writing' | 'failed'>('idle')
  const write = async (text: string) => {
    if (text.trim().length < 3 || state === 'writing') return
    setState('writing')
    try {
      const res = await fetch('/api/line', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wish: text }), signal: AbortSignal.timeout(25_000) })
      if (!res.ok) throw new Error(String(res.status))
      const made = lineFrom((await res.json()) as Written)
      saveOwnLine(made); onLine(made); setState('idle')
    } catch { setState('failed') }
  }
  return (
    <section className="part own on-dark">
      <div>
        <h2>Worried about something else?</h2>
        <form onSubmit={(e) => { e.preventDefault(); void write(wish) }}>
          <label htmlFor="wish">Tell Yosh, in any language. An AI writes the stops, and you do the checking.</label>
          <textarea id="wish" rows={1} value={wish} onChange={(e) => setWish(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void write(wish) } }} maxLength={160} autoComplete="off" enterKeyHint="go" placeholder="I always forget the…" />
          <button className="btn plain-btn" disabled={state === 'writing'}>{state === 'writing' ? 'Writing your line…' : 'Write my line'}</button>
        </form>
        <p className="suggest">Or start with {IDEAS.flatMap((i, n) => [<span key={i}>{n === IDEAS.length - 1 ? 'or ' : ''}<button disabled={state === 'writing'} onClick={() => { setWish(i); void write(i) }}>{i}</button>{n < IDEAS.length - 1 ? ',' : '.'}</span>, ' '])}</p>
        {state === 'failed' && <p className="wrong" role="alert">That didn’t work. Wait a minute and try again, or use other words.</p>}
      </div>
      {!line && <div className="own-example"><p>For “{EXAMPLE.wish}”, it wrote this:</p><ol className="track">{EXAMPLE.calls.map((c) => <li key={c}>{c}!</li>)}</ol></div>}
      {line && (
        <div className="own-result" key={line.name + line.stations.length} aria-live="polite">
          <h3>{line.name}</h3>
          <ol className="track">{line.stations.map((s) => <li key={s.id}>{s.call}!{s.camera === 'no' && <small>A photo can’t show this one, so none is sent. It rests on your word.</small>}</li>)}</ol>
          <a className="btn plain-btn" href="#/own">Start this line</a>
          <button className="link" onClick={() => { saveOwnLine(null); onLine(null) }}>Remove it</button>
        </div>
      )}
    </section>
  )
}
