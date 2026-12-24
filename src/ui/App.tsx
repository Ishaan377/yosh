import { useEffect, useState } from 'react'
import { isMuted, setMuted } from '../core/sound.ts'
import { HOME_LINE } from '../core/stations.ts'
import { loadOwnLine } from '../core/store.ts'
import type { Run } from '../core/ticket.ts'
import { Done } from './Done.tsx'
import { Home } from './Home.tsx'
import { How } from './How.tsx'
import { SoundIcon } from './icons.tsx'
import { MorningTest } from './MorningTest.tsx'
import { RunView } from './RunView.tsx'

const here = () => window.location.hash.replace(/^#\/?/, '')

export function App() {
  const [place, setPlace] = useState(here)
  const [last, setLast] = useState<{ run: Run; sample: boolean } | null>(null)
  const [mute, setMute] = useState(isMuted)
  useEffect(() => { const f = () => { setPlace(here()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const go = (to: string) => { window.location.hash = to ? `/${to}` : '/' }
  const home = () => go('')
  const own = place === 'own' ? loadOwnLine() : null
  const finish = (run: Run) => { setLast({ run, sample: place === 'sample' }); go('done') }
  const live = ['run', 'practice', 'own', 'sample'].includes(place)

  return (
    <>
      {!live && (
        <button className="mute" aria-pressed={mute} aria-label={mute ? 'Sound is off. Turn it on' : 'Sound is on. Turn it off'} onClick={() => { setMuted(!mute); setMute(!mute) }}><SoundIcon off={mute} /></button>
      )}
      {place === 'test' ? <MorningTest onBack={home} onPractice={() => go('practice')} />
        : place === 'practice' ? <RunView key="practice" line={null} onDone={home} onLeave={home} />
        : place === 'run' ? <RunView key="run" line={HOME_LINE} onDone={finish} onLeave={home} />
        : place === 'sample' ? <RunView key="sample" line={HOME_LINE} sample onDone={finish} onLeave={home} />
        : own ? <RunView key="own" line={own} onDone={finish} onLeave={home} />
        : place === 'done' && last ? <Done run={last.run} onHome={home} onReal={last.sample ? () => go('run') : undefined} />
        : place === 'how' ? <How onBack={home} />
        : <Home go={go} />}
    </>
  )
}
