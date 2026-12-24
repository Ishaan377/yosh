import { useState } from 'react'
import { Shingo } from '../art/Shingo.tsx'
import { HOME_LINE } from '../core/stations.ts'
import { clearRuns, loadOwnLine, loadRuns, noteLook } from '../core/store.ts'
import { didI, shouldReassure, type Stamp } from '../core/ticket.ts'
import { OwnLine } from './OwnLine.tsx'
import { Route } from './Route.tsx'
import { Seal } from './RunView.tsx'

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export function Home({ go }: { go: (to: string) => void }) {
  const [runs, setRuns] = useState(() => loadRuns())
  const [open, setOpen] = useState<Stamp | null>(null)
  const [calm, setCalm] = useState(false)
  const [own, setOwn] = useState(loadOwnLine)
  const now = Date.now()
  const answers = [...HOME_LINE.stations, ...(own?.stations ?? [])].map((s) => ({ s, stamp: didI(runs, s.id, now) }))
  const any = answers.some((a) => a.stamp)

  return (
    <main className="home">
      <section className="hero">
        <div className="hero-text">
          <h1><span>Point at it.</span> <span>Say it.</span> <span>Stop worrying.</span></h1>
          <p className="lead">Did you turn off the stove? Japanese train crews have a trick for doubts like that. They point at every signal and call it out loud, which cuts checking mistakes to about a sixth. Yosh brings it home, with an AI that looks where you point.</p>
          <div className="hero-buttons">
            <button className="big" onClick={() => go('practice')}>Try it with your camera</button>
            <button className="second" onClick={() => go('test')}>Take the 30-second test</button>
          </div>
          <button className="text" onClick={() => go('sample')}>No camera handy? Watch a sample run</button>
        </div>
        <Shingo pose="point" className="hero-shingo" />
      </section>
      <div className="paving" aria-hidden="true" />

      <section className="line-card">
        <div>
          <h2>Leaving home</h2>
          <p>Four stops, about twenty seconds. Walk round with your phone in one hand and point with the other.</p>
          <button className="big" onClick={() => go('run')}>Start this line</button>
        </div>
        <Route stations={HOME_LINE.stations} />
      </section>

      <OwnLine line={own} onLine={setOwn} onStart={() => go('own')} />

      <section className="did">
        <h2>Did I really?</h2>
        {any ? (
          <>
            <ul className="answers">
              {answers.map(({ s, stamp }) => (
                <li key={s.id}>
                  <button disabled={!stamp} aria-expanded={open?.station === s.id} onClick={() => { setOpen(open?.station === s.id ? null : stamp); setCalm(shouldReassure(noteLook(), Date.now())) }}>
                    <strong>{s.call}?</strong><span>{stamp ? `Yes, at ${clock(stamp.at)}` : 'Not checked today'}</span>
                  </button>
                </li>
              ))}
            </ul>
            {open && (
              <div className="proof">
                {open.photo && <img src={open.photo} alt={`What the camera saw when you called “${open.call}”`} />}
                <Seal name={open.name} agreed={open.agreed} time={clock(open.at)} />
                <p>You pointed at it and said “{open.call}” at {clock(open.at)}. {open.agreed ? `The camera agreed${open.seen ? `: ${open.seen}` : ''}.` : 'The camera couldn’t confirm it, so this rests on your own check.'}</p>
              </div>
            )}
            {calm && <p className="calm" role="status">You’ve looked a few times this hour, and the answer hasn’t changed. If checking like this keeps taking over your day, it can help to talk to a doctor or someone you trust.</p>}
            <button className="text" onClick={() => { clearRuns(); setRuns([]); setOpen(null); setCalm(false) }}>Delete today’s record</button>
          </>
        ) : (
          <p>After your first run, the answers wait here: what you checked, when, and what the camera saw. They stay in this browser and disappear after a day.</p>
        )}
      </section>

      <section className="why">
        <h2>Why pointing works</h2>
        <p>We check things on autopilot. Because the stove is nearly always off, we stop seeing it, and <a href="https://doi.org/10.1038/435439a">rare problems are the ones people miss</a>. Pointing and speaking makes you look on purpose. Japan’s Railway Technical Research Institute found that <a href="https://www.nippon.com/en/japan-topics/g02575/">errors fall to one-sixth</a>.</p>
        <p>The AI is a second pair of eyes with one firm rule: <strong>it can stop you, but it can never approve anything by itself.</strong></p>
        <button className="text" onClick={() => go('how')}>How it works, how often it’s wrong, and its limits</button>
      </section>
    </main>
  )
}
