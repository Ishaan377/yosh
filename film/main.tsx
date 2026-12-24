import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-semi-condensed/latin-600.css'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import '../src/styles.css'
import './film.css'
import { Film, type Recording, type Timeline } from './Film.tsx'

// window.seek(seconds) draws one moment of the film. render.mjs calls it for every picture.
const load = async <T,>(f: string) => (await (await fetch(`/film/assets/${f}`)).json()) as T
const line = await load<Timeline>('timeline.json'), shots: Record<string, Recording> = {}
for (const n of ['home', 'flames', 'slip', 'own', 'test']) shots[n] = await load<Recording>(`shots/${n}/times.json`)
const hands = await load<{ file: string }[]>('hands/list.json'), reels = await load<Record<string, number>>('reel/reels.json')
let set: (t: number) => void = () => {}
function Root() { const [t, s] = useState(0); set = s; return <Film t={t} line={line} shots={shots} hands={hands} reels={reels} /> }
createRoot(document.getElementById('film')!).render(<Root />)
await Promise.all(['500 40px Barlow', '600 40px Barlow', '700 40px Barlow', '600 40px "Barlow Semi Condensed"', '700 40px "Signs JP"'].map((f) => document.fonts.load(f, 'Yosh ヨシ！')))
Object.assign(window, { length_: line.length, seek: async (t: number) => { flushSync(() => set(t)); await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))) } })
document.title = 'ready'
