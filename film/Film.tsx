import type { CSSProperties, ReactNode } from 'react'
import { Hall } from '../src/art/Hall.tsx'
import { Shingo } from '../src/art/Shingo.tsx'
import type { Morning } from '../src/core/morning.ts'
import { PointIcon, SayIcon, SeeIcon } from '../src/ui/icons.tsx'
import { Seal } from '../src/ui/RunView.tsx'

export interface Cue { id: string; start: number; end: number; text: string; own?: boolean }
export interface Clip { name: string; from: number; start: number; end: number }
export interface Timeline { length: number; cues: Cue[]; scenes: { name: string; start: number; end: number }[]; clips: Clip[]; sounds: { sound: string; at: number }[] }
export interface Recording { times: number[]; marks: Record<string, number> }
interface Props { t: number; line: Timeline; shots: Record<string, Recording>; hands: { file: string; yes: boolean }[]; scores: { photos: number; stock: number; ours: number } }

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3
/** Goes from 0 to 1, starting at `from` and taking `len` seconds. */
const go = (t: number, from: number, len = 0.5) => ease((t - from) / len)
const rise = (k: number, by = 40): CSSProperties => ({ opacity: k, transform: `translateY(${(1 - k) * by}px)` })
/** A stamp lands: big, then slightly too small, then right. */
const thunk = (t: number, from: number): CSSProperties => { const k = clamp((t - from) / 0.32); return { opacity: clamp(k * 3), transform: `scale(${k < 0.7 ? 2.4 - 1.5 * (k / 0.7) : 0.9 + 0.1 * ((k - 0.7) / 0.3)}) rotate(-7deg)` } }
const SAFE: Morning = { stove: 'safe', tap: 'safe', lamp: 'safe', door: 'safe' }

export function Film({ t, line, shots, hands, scores }: Props) {
  const scene = line.scenes.find((s) => t >= s.start && t < s.end) ?? line.scenes.at(-1)!
  const cue = (id: string) => line.cues.find((c) => c.id === id)!
  const a = scene.start, inn = go(t, a, 0.45)
  const props = { t, a, cue, line, shots, hands, scores }
  const S = { hook: Hook, trains: Trains, title: Title, run: Run, wrong: Wrong, rule: Rule, finger: Finger, train: Train, own: Own, later: Later, end: End }[scene.name] as (p: SceneProps) => ReactNode
  return (
    <div className="film">
      <div className="set" style={{ opacity: scene.name === 'hook' ? 1 : inn }}><S {...props} /></div>
      <Caption t={t} cues={line.cues} hide={scene.name === 'end'} light={scene.name === 'rule' || (scene.name === 'train' && t < cue('n13').start - 0.2)} />
    </div>
  )
}

interface SceneProps extends Omit<Props, 't'> { t: number; a: number; cue: (id: string) => Cue }

function Caption({ t, cues, hide, light }: { t: number; cues: Cue[]; hide: boolean; light: boolean }) {
  const c = cues.find((x) => !x.own && t >= x.start - 0.05 && t < x.end + 0.25)
  if (!c || hide) return null
  const parts = c.text.match(/[^.?!]+[.?!]+/g)?.map((s) => s.trim()) ?? [c.text], total = c.text.length
  let at = c.start
  for (const p of parts) { const len = ((c.end - c.start) * (p.length + 1)) / total; if (t < at + len || p === parts.at(-1)) return <p className="caption" style={light ? { background: '#fff', color: 'var(--ink)' } : undefined}>{p}</p>; at += len }
  return null
}

function Phone({ t, line, shots, x, y = 40, h = 860, turn = 0 }: { t: number; line: Timeline; shots: Record<string, Recording>; x: number; y?: number; h?: number; turn?: number }) {
  const clip = line.clips.filter((c) => c.start <= t + 0.001).at(-1) ?? line.clips[0]!, shot = shots[clip.name]!, at = clip.from + Math.min(t, clip.end) - clip.start
  let i = 0
  while (i + 1 < shot.times.length && shot.times[i + 1]! <= at) i++
  return <div className="phone" style={{ left: x, top: y, height: h, width: ((h - 30) * 390) / 844 + 30, transform: `rotate(${turn}deg)` }}><img src={`/film/assets/shots/${clip.name}/${i}.jpg`} alt="" /></div>
}

function Hook({ t, a, cue }: SceneProps) {
  const stop = cue('n2').end - 0.9, day = t < stop ? Math.floor((t - a) * 2.6) % 9 : 9, found = go(t, stop + 0.25, 0.4)
  return (
    <div className="set" style={{ background: 'var(--concrete)' }}>
      <div style={{ position: 'absolute', left: 130, top: 60, width: 780, height: 866, borderRadius: 44, overflow: 'hidden' }}>
        <Hall day={day} morning={t < stop ? SAFE : { ...SAFE, stove: 'unsafe' }} />
        {found > 0 && <span style={{ position: 'absolute', left: '13%', top: '51%', width: 210, height: 210, marginLeft: -105, marginTop: -105, border: '16px solid var(--stop)', borderRadius: '50%', opacity: found, transform: `scale(${2.2 - 1.2 * found})` }} />}
      </div>
      <div style={{ position: 'absolute', left: 1010, top: 0, height: 940, width: 800, display: 'grid', alignContent: 'center', gap: 40 }}>
        <h1 style={rise(go(t, cue('n1').start + 2.5))}>Did I turn off the stove?</h1>
        <h2 style={{ ...rise(go(t, cue('n2').start)), color: 'var(--ink-soft)' }}>You probably did.</h2>
      </div>
    </div>
  )
}

function Trains({ t, a, cue }: SceneProps) {
  const n = cue('n3'), green = t > n.start + 4.3, sixth = n.start + 7.6, up = go(t, sixth, 0.6), x = 2100 - ease((t - n.start - 4.9) / 2.8) * 3300
  return (
    <div className="set" style={{ background: '#8fd0ee' }}>
      <svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(${x} 440)`}>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${i * 700} 0)`}>
              <path d={i === 0 ? 'M90 0H690V400H10V190Q20 20 90 0z' : 'M0 0H690V400H0z'} fill="#fff" />
              <rect x={i === 0 ? 18 : 0} y="250" width={i === 0 ? 672 : 690} height="46" fill="var(--go)" />
              {[0, 1, 2, 3].map((w) => <rect key={w} x={(i === 0 ? 70 : 40) + w * 156} y="70" width="112" height="112" rx="16" fill={i === 0 && w === 0 ? 'var(--platform)' : '#2f5d8c'} />)}
            </g>
          ))}
        </g>
        <path d="M1560 866V300" stroke="var(--ink)" strokeWidth="20" />
        <rect x="1470" y="110" width="180" height="420" rx="60" fill="var(--ink)" stroke="#fff" strokeWidth="10" />
        <circle cx="1560" cy="210" r="56" fill={green ? '#3a1a1d' : 'var(--stop)'} /><circle cx="1560" cy="430" r="56" fill={green ? '#25d07d' : '#0f3325'} />
      </svg>
      <div className="paving" style={{ background: 'var(--platform)', backgroundImage: 'radial-gradient(circle at center, var(--platform-dark) 0 19px, transparent 20px)', backgroundSize: '66px 66px' }} />
      <div style={{ position: 'absolute', left: 260 - (1 - go(t, a, 0.6)) * 300, top: 200, width: 590 }}><Shingo pose={green ? 'call' : 'point'} /></div>
      {green && <div className="bubble from-left" style={{ left: 860, top: 250, ...rise(go(t, n.start + 4.4, 0.3), 24) }}>Signal green!</div>}
      <div style={{ position: 'absolute', inset: 0, background: 'var(--platform)', transform: `translateY(${(1 - up) * 1080}px)`, display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 60, paddingBottom: 140 }}>
        <div style={{ display: 'flex', gap: 44 }}>{[0, 1, 2, 3, 4, 5].map((i) => { const k = i === 0 ? 0 : go(t, sixth + 0.7 + i * 0.13, 0.35); return <span key={i} style={{ width: 200, height: 200, borderRadius: '50%', background: 'var(--stop)', border: '14px solid var(--ink)', transform: `scale(${1 - k * 0.82})`, opacity: 1 - k * 0.65 }} /> })}</div>
        <h2 style={{ textAlign: 'center', maxWidth: 1400 }}>Mistakes fall to about one-sixth</h2>
        <p style={{ fontSize: 34 }}>Railway Technical Research Institute, Japan (Nippon.com)</p>
      </div>
    </div>
  )
}

function Title({ t, a, cue }: SceneProps) {
  return (
    <div className="set" style={{ background: 'var(--platform)' }}>
      <div className="paving" style={{ height: 150 }} />
      <div style={{ position: 'absolute', left: 190, top: 110, width: 760, height: 760, ...thunk(t, a + 0.15) }}>
        <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '34px solid var(--go-deep)', background: '#fff', color: 'var(--go-deep)', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 236 }}>Yosh!</div>
      </div>
      <div style={{ position: 'absolute', left: 1060, top: 175, width: 660, ...rise(go(t, cue('n4').start - 0.2)) }}><Shingo pose="salute" /></div>
    </div>
  )
}

const Light = ({ on, label, children }: { on: boolean; label: string; children: ReactNode }) => <div className="row" style={{ color: on ? 'var(--ink)' : '#8a97ab' }}><span className={`light${on ? ' on' : ''}`}>{children}</span>{label}</div>

/** What the person says out loud, shown beside the phone at the moment they say it. */
function Called({ t, line, x, y }: { t: number; line: Timeline; x: number; y: number }) {
  const c = line.cues.find((q) => q.own && t >= q.start && t < q.end + 0.5)
  return c ? <div className="bubble" style={{ left: x, top: y, translate: '-100% 0', ...rise(go(t, c.start, 0.22), 18) }}>{c.text}</div> : null
}

function Run({ t, line, shots, cue }: SceneProps) {
  const home = shots.home!.marks, clip = line.clips.filter((c) => c.name === 'home' && c.start <= t).at(-1), at = clip ? clip.from + t - clip.start : 0
  const n = cue('n5'), intro = t < line.clips.filter((c) => c.name === 'home')[1]!.start, named = (share: number) => t >= n.start + (n.end - n.start) * share
  const stop = [4, 3, 2, 1].find((i) => at >= home[`ring${i}`]! - 0.2) ?? 1, over = at >= home.ticket!
  return (
    <div className="set" style={{ background: 'var(--concrete)' }}>
      <div className="left"><div style={{ display: 'grid', gap: 46 }}>
        <Light on={intro ? named(0) : over || at >= home[`ring${stop}`]!} label="Point"><PointIcon /></Light>
        <Light on={intro ? named(0.3) : over || at >= home[`look${stop}`]! - 0.6} label="Say"><SayIcon /></Light>
        <Light on={intro ? named(0.52) : over || at >= home[`stamp${stop}`]!} label="See"><SeeIcon /></Light>
      </div></div>
      <Phone t={t} line={line} shots={shots} x={1230} />
      <Called t={t} line={line} x={1200} y={120} />
    </div>
  )
}

function Wrong({ t, a, line, shots }: SceneProps) {
  const clip = line.clips.filter((c) => (c.name === 'flames' || c.name === 'slip') && c.start <= t).at(-1), at = clip ? clip.from + t - clip.start : 0
  const slip = clip?.name === 'slip', red = clip ? go(t, clip.start + shots[clip.name]!.marks.stop! - clip.from, 0.2) : 0
  return (
    <div className="set" style={{ background: red > 0.5 ? 'var(--stop)' : 'var(--concrete)', color: red > 0.5 ? '#fff' : 'var(--ink)' }}>
      <div className="left">
        {red > 0.5 ? <><h1 style={{ fontSize: 190, ...rise(red) }}>Stop!</h1><h2 style={rise(red)}>{slip ? 'You said “on”.' : 'I see blue flames.'}</h2></>
          : <h1 style={rise(go(t, a + 0.2))}>{slip ? 'Say the wrong thing…' : 'What if you’re wrong?'}</h1>}
      </div>
      {clip && at >= 0 && <Phone t={t} line={line} shots={shots} x={1230} />}
      <Called t={t} line={line} x={1200} y={120} />
    </div>
  )
}

function Rule({ t, cue }: SceneProps) {
  const n = cue('n9'), len = n.end - n.start
  return (
    <div className="set" style={{ background: 'var(--ink)', color: '#fff' }}>
      <div style={{ position: 'absolute', left: 130, top: 0, height: 940, width: 1120, display: 'grid', alignContent: 'center', gap: 46 }}>
        <h1 style={{ maxWidth: 1120, ...rise(go(t, n.start + len * 0.16)) }}>The AI can stop you.</h1>
        <h1 style={{ maxWidth: 1120, color: 'var(--platform)', ...rise(go(t, n.start + len * 0.34)) }}>It can never approve anything by itself.</h1>
      </div>
      <span style={{ position: 'absolute', left: 1270, top: 110, width: 580, height: 580, borderRadius: '50%', background: 'var(--platform)' }} />
      <div style={{ position: 'absolute', left: 1340, top: 150, width: 440 }}><Shingo pose={t < n.start + len * 0.3 ? 'stop' : 'look'} /></div>
      <div style={{ position: 'absolute', left: 1290, top: 440, fontSize: 40, ...thunk(t, n.start + len * 0.72) }}><Seal name="Lights" agreed={false} time="9:27 AM" /></div>
    </div>
  )
}

function Dots({ t, from, lit, total, colour, label }: { t: number; from: number; lit: number; total: number; colour: string; label: string }) {
  const on = Math.round(lit * clamp((t - from) / 1.3))
  return (
    <div style={{ position: 'absolute', left: 210, top: 90, display: 'grid', gap: 40 }}>
      <h2 style={{ maxWidth: 1500 }}>{label}: <span style={{ fontVariantNumeric: 'tabular-nums' }}>{on}</span> of {total}</h2>
      <div className="dots" style={{ gridTemplateColumns: `repeat(${total > 200 ? 30 : 27}, 1fr)` }}>{Array.from({ length: total }, (_, i) => <span key={i} style={i < on ? { background: colour } : undefined} />)}</div>
      <p style={{ fontSize: 32, maxWidth: 'none' }}>Fingertips placed correctly in real first-person photos that our model never trained on</p>
    </div>
  )
}

function Finger({ t, a, cue, scores }: SceneProps) {
  const n = cue('n10'), board = cue('n11').start - 0.2, second = n.start + (n.end - n.start) * 0.44, out = go(t, board - 0.1, 0.4)
  if (t >= board) return <div className="set" style={{ background: 'var(--concrete)' }}><Dots t={t} from={board + 1.4} lit={scores.stock} total={scores.photos} colour="var(--stop)" label="Google’s hand tracker" /></div>
  return (
    <div className="set" style={{ background: 'var(--concrete)' }}>
      <div className="card" style={{ left: 160, top: 60, ...rise(go(t, a + 0.3)), opacity: go(t, a + 0.3) * (1 - out) }}><img src="/film/assets/hands/front.png" alt="" /></div>
      <div className="card" style={{ left: 1000, top: 60, ...rise(go(t, second)), opacity: go(t, second) * (1 - out) }}><img src="/film/assets/hands/own.png" alt="" /></div>
      <h2 style={{ position: 'absolute', left: 160, top: 790, fontSize: 52, opacity: go(t, a + 0.4) }}>What trackers expect</h2>
      <h2 style={{ position: 'absolute', left: 1000, top: 790, fontSize: 52, opacity: go(t, second + 0.1) }}>What your phone sees</h2>
    </div>
  )
}

const PAINTS = ['#ffc91f', '#8fd0ee', '#e6ecf1', '#7fdcae', '#ffffff', '#f4a08f']
function Train({ t, cue, hands, scores }: SceneProps) {
  const n = cue('n12'), board = cue('n13').start - 0.2
  if (t >= board) return <div className="set" style={{ background: 'var(--concrete)' }}><Dots t={t} from={board + 1.2} lit={scores.ours} total={scores.photos} colour="var(--go)" label="Our own model" /></div>
  const cols = 8, rows = 4, w = 222, h = 222
  return (
    <div className="set" style={{ background: 'var(--ink)' }}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const turn = Math.floor((t - n.start) * 2.4 + ((i * 7) % 10) / 10), k = go(t, n.start - 0.3 + (i % cols) * 0.05 + Math.floor(i / cols) * 0.07, 0.4), hand = hands[(i * 13 + Math.max(0, turn) * 31) % hands.length]!
        return <div key={i} className="tile" style={{ left: 38 + (i % cols) * (w + 10), top: 14 + Math.floor(i / cols) * (h + 10), width: w, height: h, background: PAINTS[(i * 5 + Math.max(0, turn)) % PAINTS.length], opacity: k, transform: `scale(${0.7 + 0.3 * k})` }}><img src={`/film/assets/hands/${hand.file}`} alt="" /></div>
      })}
    </div>
  )
}

function Own({ t, a, line, shots, cue }: SceneProps) {
  const n = cue('n14'), chips = ['Closing the chemistry lab', 'Did I lock the car?', 'घर से निकलना', 'Scuba gear before a dive', '寝る前の確認']
  return (
    <div className="set" style={{ background: 'var(--platform)' }}>
      <div className="left" style={{ gap: 26 }}>
        <h1 style={{ marginBottom: 14, ...rise(go(t, a + 0.1)) }}>Any worry, any language</h1>
        {chips.map((c, i) => <span key={c} className="chip" style={{ fontFamily: i === 2 || i === 4 ? '"Nirmala UI", "Yu Gothic UI", "Meiryo", sans-serif' : undefined, ...rise(go(t, n.start + 0.9 + i * 0.35, 0.4), 24) }}>{c}</span>)}
      </div>
      <Phone t={t} line={line} shots={shots} x={1230} />
    </div>
  )
}

function Later({ t, a, line, shots, cue }: SceneProps) {
  const n = cue('n15'), answer = n.end - 1.9
  return (
    <div className="set" style={{ background: 'var(--concrete)' }}>
      <div className="left" style={{ gap: 44 }}>
        <h1 style={rise(go(t, a + 0.3))}>Did I turn off the stove?</h1>
        <h1 style={{ color: 'var(--go-deep)', ...rise(go(t, answer, 0.35)) }}>Yes, at {CLOCK}.</h1>
      </div>
      <Phone t={t} line={line} shots={shots} x={1230} />
    </div>
  )
}
/** The time shown in the recording. Change it together with line n15. */
export const CLOCK = '9:27 AM'

function End({ t, cue }: SceneProps) {
  const n = cue('n16'), word = (n.end - n.start) / 3
  return (
    <div className="set" style={{ background: 'var(--platform)' }}>
      <div className="paving" style={{ height: 190 }} />
      <div style={{ position: 'absolute', left: 130, top: 0, height: 880, display: 'grid', alignContent: 'center' }}>
        {['Point at it.', 'Say it.', 'Stop worrying.'].map((s, i) => <h1 key={s} style={{ fontSize: 138, maxWidth: 'none', ...rise(go(t, n.start + i * word * 0.92, 0.35)) }}>{s}</h1>)}
      </div>
      <div style={{ position: 'absolute', left: 1220, top: 196, width: 600 }}><Shingo pose={t > cue('u7').start ? 'salute' : 'point'} /></div>
      <p className="credits" style={{ opacity: go(t, cue('u7').end, 0.4), background: 'var(--platform)', padding: '10px 16px', borderRadius: 12, left: 114, right: 'auto', width: 1692 }}>Built for SLAY HACKS 2026. The arm in the recordings is a 3D model, and the narrator is an AI voice (Kokoro); the app, its models and its answers are real. Photos: Dquai, Hannes Grobe, Dietmar Rabich, Ka23 13 (CC BY-SA 4.0) and Stilfehler (CC0), Wikimedia Commons. 3D hand: WebXR Input Profiles (MIT).</p>
    </div>
  )
}
