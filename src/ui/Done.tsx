import { Shingo } from '../art/Shingo.tsx'
import type { Run } from '../core/ticket.ts'
import { Seal } from './RunView.tsx'

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** The end of a line: a ticket with every stamp on it. */
export function Done({ run, onHome, onReal }: { run: Run; onHome: () => void; onReal?: () => void }) {
  const alone = run.stamps.filter((s) => !s.agreed).length
  return (
    <main className="page done">
      <Shingo pose="salute" className="before-shingo" />
      <h1>All clear. Off you go!</h1>
      <div className="ticket">
        <div className="ticket-head"><strong>{run.line}</strong><span>{new Date(run.startedAt).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        <div className="ticket-seals">{run.stamps.map((s) => <Seal key={s.at} name={s.name} agreed={s.agreed} time={clock(s.at)} />)}</div>
      </div>
      <p className="lead">{alone === 0 ? 'You checked everything, and the camera agreed each time.' : `You checked everything. The camera couldn’t confirm ${alone === 1 ? 'one of them' : `${alone} of them`}, so ${alone === 1 ? 'that one rests' : 'those rest'} on you.`}</p>
      {onReal ? (
        <>
          <p>That was a sample, so nothing was saved. Your own home takes about twenty seconds.</p>
          <button className="big" onClick={onReal}>Do it for real</button>
          <button className="text" onClick={onHome}>Home</button>
        </>
      ) : (
        <>
          <p>If you wonder about it later, open Yosh. The answer will be waiting.</p>
          <button className="big" onClick={onHome}>Done</button>
        </>
      )}
    </main>
  )
}
