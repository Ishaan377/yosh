import { useState } from 'react'
import { isMuted, setMuted } from '../core/sound.ts'
import { SoundIcon } from './icons.tsx'

/** The name plate, the one other place to go, and the sound switch. */
export function Bar({ here }: { here?: 'home' | 'how' }) {
  const [mute, setMute] = useState(isMuted)
  return (
    <header className="bar">
      <a className="plate" href="#/" aria-label="Yosh, home" aria-current={here === 'home' ? 'page' : undefined}>Yosh</a>
      <div className="bar-end">
        <a className="link" href="#/how" aria-current={here === 'how' ? 'page' : undefined}>How it works</a>
        <button className="icon-btn" aria-pressed={mute} aria-label={mute ? 'Sound is off. Turn it on' : 'Sound is on. Turn it off'} onClick={() => { setMuted(!mute); setMute(!mute) }}><SoundIcon off={mute} /></button>
      </div>
    </header>
  )
}
