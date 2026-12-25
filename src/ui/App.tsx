import { useEffect, useState } from 'react'
import { HOME_LINE } from '../core/stations.ts'
import { loadOwnLine } from '../core/store.ts'
import type { Run } from '../core/ticket.ts'
import { Done } from './Done.tsx'
import { Home } from './Home.tsx'
import { How } from './How.tsx'
import { MorningTest } from './MorningTest.tsx'
import { RunView } from './RunView.tsx'
import { Safety } from './Safety.tsx'

const here = () => window.location.hash.replace(/^#\/?/, '')
const TITLES: Record<string, string> = { run: 'Leaving home', practice: 'Point at anything', own: 'Your line', sample: 'A sample run', test: 'Fourteen mornings', done: 'All clear', how: 'Why Yosh exists' }

export function App() {
  const [place, setPlace] = useState(here), [last, setLast] = useState<{ run: Run; sample: boolean } | null>(null)
  useEffect(() => { const f = () => { setPlace(here()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  useEffect(() => { document.title = TITLES[place] ? `Yosh: ${TITLES[place]}` : 'Yosh: for everyone who goes back to check the stove' }, [place])
  const finish = (run: Run) => { setLast({ run, sample: place === 'sample' }); window.location.hash = '/done' }
  const page = () => {
    const own = place === 'own' ? loadOwnLine() : null
    if (place === 'test') return <MorningTest />
    if (place === 'how') return <How />
    if (place === 'practice') return <RunView line={null} onDone={finish} />
    if (place === 'run' || place === 'sample') return <RunView line={HOME_LINE} sample={place === 'sample'} onDone={finish} />
    if (own) return <RunView line={own} onDone={finish} />
    if (place === 'done' && last) return <Done {...last} />
    return <Home />
  }
  return <Safety key={place}>{page()}</Safety>
}
