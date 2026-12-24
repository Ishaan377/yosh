import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react'
import { Shingo, type Pose } from '../art/Shingo.tsx'
import { judgeCall, type Call } from '../core/call.ts'
import { lookAt, snapshot } from '../core/camera.ts'
import { start, step, type CheckEvent, type CheckState } from '../core/check.ts'
import { chooseCall, phrasesFor } from '../core/fit.ts'
import { onScreen } from '../core/frame.ts'
import type { Heard } from '../core/listen.worker.ts'
import type { Spot } from '../core/pointer.ts'
import { practiceStation } from '../core/practice.ts'
import { clipFor } from '../core/sample.ts'
import { play } from '../core/sound.ts'
import type { Line, Station } from '../core/stations.ts'
import { saveRun } from '../core/store.ts'
import type { Run, Stamp } from '../core/ticket.ts'
import { BackIcon, PointIcon, SayIcon, SeeIcon } from './icons.tsx'
import { Sign } from './Sign.tsx'
import { loadPointer, usePointer } from './usePointer.ts'
import { useVoice } from './useVoice.ts'

const ANYTHING: Station = { id: 'practice', name: 'Anything', call: 'what it is', claim: '', objects: [], safe: [], unsafe: [], says: { safe: [], unsafe: [] } }

interface Props { line: Line | null; sample?: boolean; onDone: (run: Run) => void; onLeave: () => void }

/** One run along a line of checks. Without a line it is practice: point at anything and say what it is. */
export function RunView({ line, sample = false, onDone, onLeave }: Props) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [problem, setProblem] = useState('')
  const [opening, setOpening] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const [playing, setPlaying] = useState(false)

  const open = async (withVoice: boolean) => {
    setOpening(true); setProblem(''); setQuiet(!withVoice)
    loadPointer()
    const video = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video, audio: withVoice ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false }))
    } catch (e) {
      const name = e instanceof DOMException ? e.name : ''
      setProblem(name === 'NotAllowedError' ? 'Yosh needs permission to use the camera. Allow it in your browser’s address bar, then try again.'
        : name === 'NotFoundError' ? (withVoice ? 'No camera or microphone was found. If you have a camera, try the button without the microphone.' : 'No camera was found on this device. You can still take the 30-second test.')
        : 'The camera didn’t start. Close other apps that use it, then try again.')
    }
    setOpening(false)
  }
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream])

  if (stream || playing) return <Live stream={stream} line={line} quiet={quiet} onDone={onDone} onLeave={onLeave} />
  if (sample)
    return (
      <main className="page before">
        <button className="back" onClick={onLeave}><BackIcon />Back</button>
        <Shingo pose="look" className="before-shingo" />
        <h1>A sample run</h1>
        <p className="lead">No camera needed. This is the real app, working live on a recording.</p>
        <ul className="plain">
          <li>The arm is a 3D model, the photos are real, and the voice is a computer’s.</li>
          <li>Everything else happens now: Yosh finds the finger, hears the call, and asks the AI what it sees.</li>
          <li>Something is wrong at the first stop. See if Yosh notices.</li>
          <li>The first time, it loads about 40 MB. Turn your sound on.</li>
        </ul>
        <button className="big" onClick={() => { loadPointer(); setPlaying(true) }}>Start the sample</button>
      </main>
    )
  return (
    <main className="page before">
      <button className="back" onClick={onLeave}><BackIcon />Back</button>
      <Shingo pose="look" className="before-shingo" />
      <h1>{line ? line.name : 'Point at anything'}</h1>
      <p className="lead">{line ? 'Go to each thing, point at it with one finger, and say it out loud.' : 'Your cup, your phone, a door. Point at it with one finger and say what it is.'}</p>
      <ul className="plain">
        <li>Your finger and your voice are read on this device.</li>
        <li>For each check, one photo goes to an AI service (Adaption) that looks for things like a flame or an open door. Yosh doesn’t keep it.</li>
        <li>Your record stays in this browser and is deleted after a day.</li>
        <li>The first time, it loads about 40 MB. After that it’s quick.</li>
      </ul>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <button className="big" disabled={opening} onClick={() => void open(true)}>{opening ? 'Starting…' : 'Turn on camera and microphone'}</button>
      <button className="text" disabled={opening} onClick={() => void open(false)}>Use the camera only, and tap instead of talking</button>
    </main>
  )
}

type Action = CheckEvent | { type: 'next' }
const reduce = (s: CheckState, a: Action): CheckState => (a.type === 'next' ? start(s.attempt) : step(s, a))

/** Without a stream, short recordings stand in for the camera and the microphone. */
function Live({ stream, line, quiet, onDone, onLeave }: { stream: MediaStream | null; line: Line | null; quiet: boolean; onDone: (r: Run) => void; onLeave: () => void }) {
  const stations = useMemo(() => line?.stations ?? [ANYTHING], [line])
  const [index, setIndex] = useState(0)
  const [named, setNamed] = useState<Station | null>(null)
  const [state, send] = useReducer(reduce, undefined, () => start())
  const [finger, setFinger] = useState<Spot | null>(null)
  const [heard, setHeard] = useState('')
  const [practised, setPractised] = useState(0)
  const [looks, setLooks] = useState(0)
  const video = useRef<HTMLVideoElement>(null)
  const run = useRef<Run>({ id: crypto.randomUUID(), line: line?.name ?? 'Practice', startedAt: Date.now(), stamps: [] })
  const photo = useRef('')
  const station = line ? stations[index]! : (named ?? ANYTHING)
  const facing = stream?.getVideoTracks()[0]?.getSettings().facingMode
  const mirrored = stream !== null && facing !== 'environment'

  useEffect(() => { if (video.current && stream) { video.current.srcObject = stream; void video.current.play().catch(() => undefined) } }, [stream])

  const call = useCallback((c: Call) => send({ type: 'heard', call: c, t: performance.now() }), [])
  const kinds = useMemo(() => phrasesFor(line ? stations[index]! : ANYTHING), [line, stations, index])
  const onHeard = useCallback((h: Heard) => {
    setHeard(h.text.trim())
    if (!line) {
      const s = practiceStation(h.text)
      if (s) { setNamed(s); call('match') }
      return
    }
    const byFit = chooseCall(kinds.kinds, h.fit, h.best), byText = judgeCall(h.text, stations[index]!)
    call(byFit === 'contradiction' || byText === 'contradiction' ? 'contradiction' : byFit === 'match' || byText === 'match' ? 'match' : 'none')
  }, [line, kinds, call, stations, index])
  const speaker = useRef<{ ctx: AudioContext; out: GainNode } | null>(null)
  const ears = useMemo(() => {
    if (!stream) return (ctx: AudioContext) => { const out = ctx.createGain(); out.connect(ctx.destination); speaker.current = { ctx, out }; return out }
    return quiet || stream.getAudioTracks().length === 0 ? null : (ctx: AudioContext) => ctx.createMediaStreamSource(stream)
  }, [stream, quiet])
  const { status } = useVoice(ears, () => (line ? kinds.list : []), onHeard)
  useSample(stream ? null : clipFor(station.id, looks), video, speaker, status.state !== 'loading' && state.phase !== 'stopped')

  usePointer(video, state.phase === 'ready', (on, target) => {
    setFinger(target)
    send({ type: 'point', on, t: performance.now(), target: target ?? { x: 0.5, y: 0.5 } })
  })
  const pointing = state.pointedAt !== undefined && finger !== null
  useEffect(() => { if (pointing) play('point') }, [pointing])

  // Both the finger and the voice are in: take one picture and ask for a second opinion.
  useEffect(() => {
    if (state.phase !== 'looking' || !video.current || !state.target) return
    let gone = false
    photo.current = snapshot(video.current, state.target, 220, true)
    const attempt = state.attempt
    // A photo can't settle this one, so none is sent and the check rests on the person.
    const look = station.camera === 'no' ? Promise.resolve({ verdict: 'unsure' as const, seen: '' }) : lookAt(snapshot(video.current, state.target, 640, true), station.claim, line ? 'check' : 'name')
    void look.then((l) => { if (!gone) send({ type: 'look', attempt, verdict: l.verdict, seen: l.seen, t: performance.now() }) })
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.attempt])

  useEffect(() => {
    if (state.phase === 'stopped') play('stop')
    if (state.phase !== 'stamped') return
    play('stamp')
    const stamp: Stamp = { station: station.id, name: station.name, call: station.call, at: Date.now(), agreed: Boolean(state.agreed), seen: state.seen ?? '', photo: photo.current }
    if (line) { run.current.stamps = [...run.current.stamps, stamp]; if (stream) saveRun(run.current) }
    const timer = window.setTimeout(() => {
      if (line && index + 1 >= stations.length) { play('depart'); onDone(run.current); return }
      if (line) setIndex((i) => i + 1); else { setNamed(null); setPractised((n) => n + 1) }
      setHeard(''); setFinger(null); setLooks(0); send({ type: 'next' })
    }, 2100)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase])

  const said = state.calledAt !== undefined || state.phase === 'looking' || state.phase === 'stamped'
  const pointed = state.phase !== 'ready' ? state.reason !== 'said' || pointing : pointing
  const pose: Pose = state.phase === 'stopped' ? 'stop' : state.phase === 'stamped' ? 'salute' : state.phase === 'looking' ? 'look' : pointed ? 'call' : 'point'
  const thing = station.name.toLowerCase()
  const message =
    state.phase === 'looking' ? 'Looking where you pointed…'
    : state.phase === 'stamped' ? (state.agreed ? (line ? 'Yosh! It looks right to me too.' : `Yosh! That’s your ${thing}.`) : state.overruled || station.camera === 'no' ? 'Yosh! Stamped on your word.' : 'Yosh! Your check counts. I couldn’t tell from here.')
    : pointed && !said ? (line ? `Good. Now say “${station.call}!”` : 'Good. Now say what it is.')
    : said ? 'Heard you. Now point at it.'
    : line ? `Point at your ${thing} with one finger.` : 'Point at something with one finger.'
  const canTap = quiet || status.state === 'failed'

  return (
    <main className={`live is-${state.phase}`}>
      <video ref={video} playsInline muted className={mirrored ? 'mirrored' : ''} />
      {finger && state.phase === 'ready' && <Ring video={video.current} at={finger} mirrored={mirrored} />}
      <header className="live-top">
        <button className="back" onClick={onLeave} aria-label="Leave this run"><BackIcon /></button>
        <Sign name={line ? station.name : named ? named.name : 'Anything'} prev={line ? stations[index - 1]?.name : undefined} next={line ? stations[index + 1]?.name : undefined} step={line ? index + 1 : undefined} total={line ? stations.length : undefined} />
      </header>

      {state.phase === 'stamped' && <Seal name={station.name} agreed={Boolean(state.agreed)} />}

      <section className="deck">
        <Shingo pose={pose} className="deck-shingo" />
        <p className="deck-say" aria-live="assertive">{state.phase === 'stopped' ? (state.reason === 'said' ? 'Stop! You said it isn’t safe.' : 'Stop! Look again.') : message}</p>
        {state.phase === 'stopped' ? (
          <div className="deck-stop">
            <p>{state.reason === 'said' ? `Fix the ${thing} first, then check it again.` : line ? `I see: ${state.seen || 'something that doesn’t look safe'}.` : `I see: ${state.seen || 'something else'}.`}</p>
            <button className="big" onClick={() => { setNamed(null); setHeard(''); setLooks((n) => n + 1); send({ type: 'again' }) }}>{stream ? 'Look again' : 'Turn it off and look again'}</button>
            {state.reason === 'seen' && line && stream && <button className="text" onClick={() => send({ type: 'overrule' })}>The camera is wrong. Stamp my check</button>}
          </div>
        ) : (
          <>
            <ol className="lamps">
              <Lamp on={pointed} label="Point"><PointIcon /></Lamp>
              <Lamp on={said} label="Say"><SayIcon /></Lamp>
              <Lamp on={state.phase === 'stamped' && Boolean(state.agreed)} busy={state.phase === 'looking'} dim={state.phase === 'stamped' && !state.agreed} label="See"><SeeIcon /></Lamp>
            </ol>
            {state.phase === 'ready' && canTap && line && <button className="big" onClick={() => call('match')}>Tap to call “{station.call}”</button>}
            {state.phase === 'ready' && canTap && !line && <NameIt onName={(t) => { const s = practiceStation(t); if (s) { setNamed(s); call('match') } }} />}
            {state.phase === 'ready' && !canTap && (
              <p className="deck-ear">{status.state === 'loading' ? `Getting ready to listen… ${Math.round(status.done * 100)}%` : heard ? `I heard: “${heard}”` : 'Listening'}</p>
            )}
          </>
        )}
        {!line && practised > 0 && state.phase === 'ready' && <p className="deck-ear">{practised} {practised === 1 ? 'thing' : 'things'} called so far.</p>}
      </section>
    </main>
  )
}

/** Plays one recording, picture and sound, again and again until the stop is done. */
function useSample(clip: string | null, video: RefObject<HTMLVideoElement | null>, speaker: RefObject<{ ctx: AudioContext; out: GainNode } | null>, on: boolean) {
  useEffect(() => { if (clip && video.current) video.current.src = `/sample/${clip}.mp4` }, [clip, video])
  useEffect(() => {
    const v = video.current
    if (!clip || !v || !on) return // paused: the picture stays where it is
    let gone = false, sound: AudioBufferSourceNode | undefined
    const data = fetch(`/sample/${clip}.mp3`).then((r) => r.arrayBuffer()).then((b) => speaker.current?.ctx.decodeAudioData(b))
    const begin = async () => {
      v.currentTime = 0
      const [buffer] = await Promise.all([data.catch(() => undefined), v.play().catch(() => undefined)]), s = speaker.current
      if (gone || !buffer || !s) return
      sound?.stop(); sound = s.ctx.createBufferSource(); sound.buffer = buffer; sound.connect(s.out); sound.start(0, v.currentTime)
    }
    const again = () => void begin()
    v.addEventListener('ended', again); again()
    return () => { gone = true; v.removeEventListener('ended', again); v.pause(); sound?.stop() }
  }, [clip, on, video, speaker])
}

function Ring({ video, at, mirrored }: { video: HTMLVideoElement | null; at: Spot; mirrored: boolean }) {
  if (!video) return null
  const { x, y } = onScreen(at, { width: video.videoWidth, height: video.videoHeight }, { width: video.clientWidth, height: video.clientHeight }, mirrored)
  return <span className="ring" style={{ left: x, top: y }} />
}

function Lamp({ on, busy, dim, label, children }: { on: boolean; busy?: boolean; dim?: boolean; label: string; children: React.ReactNode }) {
  return <li className={`lamp${on ? ' on' : ''}${busy ? ' busy' : ''}${dim ? ' dim' : ''}`}><span>{children}</span>{label}</li>
}

function NameIt({ onName }: { onName: (t: string) => void }) {
  const [t, setT] = useState('')
  return (
    <form className="name-it" onSubmit={(e) => { e.preventDefault(); onName(t) }}>
      <label htmlFor="thing">What is it?</label>
      <input id="thing" value={t} onChange={(e) => setT(e.target.value)} autoComplete="off" placeholder="Cup" />
      <button className="big">Call it</button>
    </form>
  )
}

export function Seal({ name, agreed, time }: { name: string; agreed: boolean; time?: string }) {
  return (
    <div className={`seal${agreed ? '' : ' alone'}`} role="img" aria-label={`${name}, stamped${time ? ` at ${time}` : ''}`}>
      <span className="seal-top">{agreed ? 'Point · Say · See' : 'Point · Say'}</span>
      <strong>{name}</strong>
      <span className="seal-time">{time ?? new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
    </div>
  )
}
