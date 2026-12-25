import type { CSSProperties, ReactNode } from 'react'
import { Stamp } from '../src/ui/Stamp.tsx'
import { RESULTS as R } from '../src/ui/results.ts'

/** The demo film. Every picture is a pure function of the time, so it can be drawn one frame at a time. */
interface Cue { id: string; start: number; end: number; text: string; own?: boolean }
interface Clip { name: string; from: number; start: number; end: number }
export interface Timeline { length: number; cues: Cue[]; scenes: { name: string; start: number; end: number }[]; clips: Clip[]; sounds: { sound: string; at: number }[] }
export interface Recording { times: number[]; marks: Record<string, number> }
interface Props { t: number; line: Timeline; shots: Record<string, Recording>; hands: { file: string }[]; reels: Record<string, number> }

const A = '/film/assets', clamp = (v: number) => Math.min(1, Math.max(0, v)), ease = (v: number) => 1 - (1 - clamp(v)) ** 3, both = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k) }
/** Goes from 0 to 1, starting at `from` and taking `len` seconds. */
const go = (t: number, from: number, len = 0.5) => ease((t - from) / len)
/** Uncovers something from its left edge, the way the signs on the site appear. */
const wipe = (k: number): CSSProperties => ({ clipPath: `inset(-10% ${(1 - k) * 100}% -20% 0)` })
const shown = (k: number): CSSProperties => ({ opacity: k })

export function Film({ t, line, shots, hands, reels }: Props) {
  const scene = line.scenes.find((s) => t < s.end) ?? line.scenes.at(-1)!, a = scene.start, cue = (id: string) => line.cues.find((c) => c.id === id)!, mine = line.clips.filter((c) => c.start >= a - 0.02 && c.start < scene.end - 0.02), clip = mine.filter((c) => c.start <= t + 0.001).at(-1) ?? mine[0]
  const at = clip ? clip.from + Math.max(0, Math.min(t, clip.end) - clip.start) : 0, m = clip ? shots[clip.name]!.marks : {}
  /** One picture of a shot that was rendered in Blender. */
  const reel = (name: string) => <img className="full" src={`${A}/reel/${name}/${String(Math.min(reels[name]! - 1, Math.max(0, Math.round((t - a) * 30)))).padStart(4, '0')}.jpg`} alt="" />
  /** The recording of the real app at this moment. */
  const app = () => { const s = shots[clip!.name]!; let i = 0; while (i + 1 < s.times.length && s.times[i + 1]! <= at + 0.001) i++; return `${A}/shots/${clip!.name}/${i}.jpg` }
  const phone = (style?: CSSProperties) => <div className="phone" style={style}><img src={app()} alt="" /></div>

  let picture: ReactNode = null
  switch (scene.name) {
    case 'hook': {
      const q = cue('n1').start + 2.55
      picture = <>{reel('flame')}<div className="shade" style={shown(go(t, q - 0.3, 0.6))} /><h1 className="big low" style={wipe(go(t, q, 0.7))}>Did I turn off the stove?</h1></>; break
    }
    case 'who': {
      const adhd = cue('n18').start + 2.0, cuts = line.sounds.filter((s) => s.sound === 'tick' && s.at >= a && s.at < scene.end), n = cuts.filter((s) => s.at <= t + 0.001).length, stove = n % 2 === 1
      picture = n
        ? <><img className="full" src={`${A}/ride/${stove ? 'n112' : 'n376'}.jpg`} alt="" style={{ scale: String(1.02 + (t - cuts[n - 1]!.at) * 0.03) }} /><div className="shade" /><h1 className="big low">{stove ? 'Is it off?' : 'Is it locked?'}</h1><p className="source" style={{ ...shown(go(t, cue('n19').start + 2.6, 0.4)), bottom: 'auto', top: 54, color: '#13211b' }}>van den Hout and Kindt, 2003; Radomsky et al., 2006</p></>
        : <><img className="full" src={`${A}/ride/n332.jpg`} alt="" style={{ scale: String(1.03 + (t - a) * 0.008) }} /><div className="shade strong" /><h1 className="big low two"><span style={wipe(go(t, cue('n18').start, 0.5))}>It happens to everybody.</span><span style={wipe(go(t, adhd, 0.6))}>With ADHD, maybe every day.</span></h1></>
      break
    }
    case 'trains': { const s = cue('n3').end - 2.5; picture = <>{reel('cab')}<p className="source" style={shown(go(t, s, 0.4))}>Railway Technical Research Institute, Japan</p></>; break }
    case 'title': picture = reel('hall'); break
    case 'run': {
      const n5 = cue('n5'), begun = t >= n5.end + 0.2, stop = !begun || at < m.stamp1! + 1.65 ? 1 : at < m.stamp2! + 1.65 ? 2 : at < m.stamp3! + 1.65 ? 3 : 4, done = begun && at >= m[`stamp${stop}`]!, over = begun && at >= m.ticket!
      const [name, before, after] = ([['Stove off!', 26, 45], ['Tap off!', 62, 80], ['Lights off!', 97, 115], ['Door locked!', 131, 148]] as const)[stop - 1]!, u = cue(`u${stop}`), stamped = line.sounds.filter((s) => s.sound === 'stamp' && s.at >= a)[stop - 1]!.at
      const word = (i: number) => t >= n5.start + [0.1, 1.05, 2.0][i]!, on = begun ? [true, t >= u.end - 0.1, done] : [word(0), word(1), word(2)], zoom = 1.06 + (t - a) * 0.0012
      picture = (
        <>
          <img className="full soft" src={`${A}/ride/${before}.jpg`} alt="" style={{ scale: String(zoom) }} /><img className="full soft" src={`${A}/ride/${after}.jpg`} alt="" style={{ scale: String(zoom), opacity: begun ? go(t, stamped, 0.25) : 0 }} /><div className="shade strong" />
          <div className="lamps3">{['Point', 'Say', 'See'].map((l, i) => { const busy = begun && i === 2 && at >= m[`look${stop}`]! && !done; return <div key={l} style={shown(begun ? 1 : go(t, n5.start + [0.1, 1.05, 2.0][i]!, 0.3))}><img src={`${A}/lamps/bulb-${busy ? 'amber' : on[i] ? 'green' : 'off'}.png`} alt="" />{l}</div> })}</div>
          {begun && !over && <h1 className="big low call"><span className="sig"><img src={`${A}/lamps/signal-off.png`} alt="" /><img src={`${A}/lamps/signal-${done ? 'green' : 'red'}.png`} alt="" /></span><span style={wipe(go(t, u.start, 0.4))}>{name}</span></h1>}
          {over && <h1 className="big low" style={wipe(go(t, line.clips.find((c) => c.name === 'home' && c.from >= m.ticket!)!.start, 0.5))}>Off you go.</h1>}
          {phone()}
        </>
      ); break
    }
    case 'wrong': {
      if (clip!.name === 'flames') { picture = <img className="full" src={app()} alt="" />; break }
      const hit = line.sounds.filter((s) => s.sound === 'stop' && s.at >= a)[1]!.at
      picture = <><img className="full soft" src={`${A}/ride/45.jpg`} alt="" /><div className="shade strong" /><div className="full red" style={{ clipPath: `inset(0 ${(1 - go(t, hit, 0.45)) * 100}% 0 0)` }} /><h1 className="big low" style={wipe(go(t, cue('u6').start, 0.4))}>“Stove on!”</h1>{phone()}</>; break
    }
    case 'rule': {
      const c = cue('n9'), stopAt = c.start + 1.75, never = c.start + 3.15, tell = c.start + 5.75, last = t >= tell
      picture = (
        <div className="full ink">
          <h1 className="big rule"><span style={wipe(go(t, stopAt, 0.5))}>The AI can stop you.</span><span style={wipe(go(t, never, 0.6))}>It can never say yes for you.</span></h1>
          <div className="lamps3 rule-lamps">{['Point', 'Say', 'See'].map((l, i) => <div key={l}><img src={`${A}/lamps/bulb-${i < 2 ? 'off' : last ? 'amber' : t >= never ? 'green' : 'off'}.png`} alt="" />{l}</div>)}</div>
          <div className="sig giant" style={{ rotate: `${t > never && t < never + 0.7 ? Math.sin((t - never) * 42) * 2.4 * (1 - (t - never) / 0.7) : 0}deg` }}><img src={`${A}/lamps/signal-off.png`} alt="" /><img src={`${A}/lamps/signal-red.png`} alt="" style={{ opacity: t >= stopAt - 1 ? 1 : 0 }} /></div>
          {last && <div className="word-stamp" style={{ scale: String(2.1 - 1.1 * go(t, tell + 0.55, 0.22)), opacity: clamp((t - tell - 0.5) * 9) }}><Stamp call="Stove off" at={new Date(2026, 11, 25, 9, 27).getTime()} agreed={false} /></div>}
        </div>
      ); break
    }
    case 'finger': {
      const chart = cue('n11').start - 0.35
      if (t >= chart) { picture = <Chart t={t} a={chart} stock={[cue('n11').end - 1.9, 1.5]} />; break }
      const z = 1 + (t - a) * 0.004
      picture = <div className="split">{([['front', 'Hand trackers learn from hands like this.', 1.2], ['own', 'When you point, your phone sees this.', 5.0]] as const).map(([f, l, d]) => <figure key={f} style={{ clipPath: `inset(0 0 ${(1 - go(t, f === 'own' ? cue('n10').start + 4.3 : a, 0.6)) * 100}% 0)` }}><img src={`${A}/hand-${f}.jpg`} alt="" style={{ scale: String(z) }} /><div className="shade" /><figcaption style={shown(go(t, cue('n10').start + d, 0.4))}>{l}</figcaption></figure>)}</div>; break
    }
    case 'model': {
      const chart = cue('n13').start - 0.3
      if (t >= chart) { picture = <Chart t={t} a={-9} stock={[-9, 1]} ours={[cue('n13').end - 1.7, 1.7]} />; break }
      const y = (t - a) * 34, tone = ['#b7c4b2', '#35604c', '#efece0', '#99aa95', '#1f3a2f', '#cdd7c8', '#7f9c89'], small = cue('n12').start + 8.9
      picture = (
        <div className="full ink">
          <div className="wall" style={{ transform: `translateY(${-y}px)` }}>{Array.from({ length: 9 * 9 }, (_, i) => <div key={i} style={{ background: tone[(i * 5 + Math.floor(i / 9) * 3) % 7] }}><img src={`${A}/hands/${hands[(i * 7) % hands.length]!.file}`} alt="" /></div>)}</div>
          <div className="shade strong" /><h1 className="big low"><span style={{ ...wipe(go(t, cue('n12').start + 1.9, 0.6)), display: t < small ? undefined : 'none' }}>47,000 pictures of a 3D hand</span>{t >= small && <span style={wipe(go(t, small, 0.6))}>3.6 MB, on your phone</span>}</h1>
        </div>
      ); break
    }
    case 'own': { // first what somebody types, then what the AI makes of it
      const k = both((t - line.clips.filter((c) => c.name === 'own')[1]!.start + 0.15) / 1.0), s = 1.28 + 0.52 * k, x = 0.545 * k, y = 0.13 + 0.08 * k
      picture = <div className="full" style={{ background: 'var(--bottle)' }}><img className="full" src={app()} alt="" style={{ transform: `scale(${s}) translate(${-x * 100}%, ${-y * 100}%)`, transformOrigin: '0 0' }} /></div>; break
    }
    case 'test': picture = <img className="full" src={app()} alt="" />; break
    case 'later': {
      const n = cue('n15'), ask = n.end - 2.75, yes = n.end - 1.75
      picture = <><img className="full soft" src="/ride/clear-wide.webp" alt="" style={{ scale: String(1.05 + (t - a) * 0.002) }} /><div className="shade strong" /><h1 className="big low two"><span style={wipe(go(t, ask, 0.4))}>Stove off?</span><span style={wipe(go(t, yes, 0.5))}>Yes, 9:27.</span></h1>{phone()}</>; break
    }
    default: {
      const n = cue('n16'), yosh = cue('u7').start, card = a + 7.9, k = go(t, card, 0.5), swing = Math.exp(-(t - card) * 1.5) * Math.sin((t - card) * 5.2) * 3.2
      picture = (
        <>
          {reel('out')}<div className="shade" style={shown(go(t, n.start, 0.5) * (1 - go(t, yosh + 1.2, 0.5)))} />
          {t < yosh && <h1 className="big low" style={wipe(go(t, n.start + 0.6, 0.6))}>Did you turn off the stove?</h1>}{t >= yosh && t < yosh + 1.7 && <h1 className="big low yosh" style={shown(1 - go(t, yosh + 1.25, 0.45))}>Yosh!</h1>}
          <div className="full day" style={shown(both((t - a - 7.3) / 0.7))} />
          {t >= card && <div className="end-sign" style={{ translate: `0 ${(1 - k) * -560}px`, rotate: `${swing}deg` }}><i /><i /><div className="end-board"><b>Yosh</b><span lang="ja">ヨシ！</span><em /><small>For everyone who goes back to check the stove</small></div><span className="sig"><img src={`${A}/lamps/signal-off.png`} alt="" /><img src={`${A}/lamps/signal-green.png`} alt="" /></span></div>}
          <p className="credits" style={shown(go(t, card + 0.9, 0.6))}>yosh-home.vercel.app. Made for SLAY HACKS 2026. Everything you saw the app do was recorded from the real app.<br />Hallway, train, glove and hands modelled in Blender. Photos in the recordings: Dquai, Hannes Grobe, Dietmar Rabich and Ka23 13 (CC BY-SA 4.0), Stilfehler (CC0), from Wikimedia Commons.<br />The voices are computer-made (Kokoro).</p>
        </>
      )
    }
  }
  return <div className="film">{picture}<Caption t={t} cues={line.cues} /></div>
}

/** These are on the screen already, in large letters. */
const BIG = new Set(['It happens to everybody.', 'Did I turn off the stove?', 'So, did you turn off the stove?', 'Stove off?', 'Yes, at nine twenty-seven.'])

/** What the narrator is saying, one sentence at a time. */
function Caption({ t, cues }: { t: number; cues: Cue[] }) {
  const c = cues.find((x) => !x.own && t >= x.start - 0.05 && t < x.end + 0.2)
  if (!c) return null
  const parts = c.text.match(/[^.?!]+[.?!]+/g)?.map((s) => s.trim()) ?? [c.text], total = c.text.length
  let at = c.start
  for (const p of parts) { const len = ((c.end - c.start) * (p.length + 1)) / total; if (t < at + len || p === parts.at(-1)) return BIG.has(p) ? null : <p className="caption">{p.replaceAll("'", '’')}</p>; at += len }
  return null
}

function Chart({ t, a, stock, ours }: { t: number; a: number; stock: [number, number]; ours?: [number, number] }) {
  const rows = [['Google’s hand tracker', stock, R.point.stock], ['Our own model', ours, R.point.ours]] as const
  return (
    <div className="full chart">
      <h1 style={wipe(go(t, a, 0.6))}>Finding the fingertip in {R.point.photos} real photos</h1>
      {rows.map(([name, when, hit]) => { const n = when ? Math.round(hit * both((t - when[0]) / when[1])) : 0; return <div key={name} style={shown(go(t, a + 0.3, 0.5))}><p><b>{name}</b><b>{n > 0 ? `${n} of ${R.point.photos}` : ''}</b></p><div>{Array.from({ length: R.point.photos }, (_, i) => <i key={i} className={i < n ? 'hit' : ''} />)}</div></div> })}
    </div>
  )
}
