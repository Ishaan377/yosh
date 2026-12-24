import '@fontsource/m-plus-rounded-1c/latin-500.css'
import '@fontsource/m-plus-rounded-1c/latin-800.css'
import '@fontsource/m-plus-rounded-1c/latin-900.css'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import '../src/styles.css'
import './film.css'
import { Film, type Recording, type Timeline } from './Film.tsx'

// window.seek(seconds) draws one moment of the film. render.mjs calls it for every picture.
const load = async <T,>(f: string) => (await (await fetch(`/film/assets/${f}`)).json()) as T
const line = await load<Timeline>('timeline.json'), shots: Record<string, Recording> = {}
for (const n of ['home', 'flames', 'slip', 'own']) shots[n] = await load<Recording>(`shots/${n}/times.json`)
const hands = await load<{ file: string; yes: boolean }[]>('hands/list.json'), scores = await load<{ photos: number; stock: number; ours: number }>('scores.json')
let set: (t: number) => void = () => {}
function Root() { const [t, s] = useState(0); set = s; return <Film t={t} line={line} shots={shots} hands={hands} scores={scores} /> }
createRoot(document.getElementById('film')!).render(<Root />)
await Promise.all([500, 800, 900].map((w) => document.fonts.load(`${w} 40px "M PLUS Rounded 1c"`)))
Object.assign(window, { length_: line.length, seek: async (t: number) => { flushSync(() => set(t)); await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))) } })
document.title = 'ready'
