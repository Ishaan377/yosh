import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react'
import { judgeCall, type Call } from '../core/call.ts'
import { cameraProblem, lookAt, snapshot, withoutVoice } from '../core/camera.ts'
import { start, step, type CheckEvent, type CheckState } from '../core/check.ts'
import { chooseCall, phrasesFor } from '../core/fit.ts'
import { onScreen } from '../core/frame.ts'
import type { Heard } from '../core/listen.worker.ts'
import type { Spot } from '../core/pointer.ts'
import { compareWith, settle } from '../core/names.ts'
import { practiceStation, thing as something } from '../core/practice.ts'
import { clipFor } from '../core/sample.ts'
import { play } from '../core/sound.ts'
import type { Line, Station } from '../core/stations.ts'
import { saveRun } from '../core/store.ts'
import type { Run, Stamp as Mark } from '../core/ticket.ts'
import { Bar } from './Bar.tsx'
import { CloseIcon } from './icons.tsx'
import { Stamp } from './Stamp.tsx'
import { StationSign } from './StationSign.tsx'
import { loadPointer, usePointer } from './usePointer.ts'
import { useVoice } from './useVoice.ts'

const ANYTHING: Station = { id: 'practice', name: 'Anything', call: 'what it is', claim: '', objects: [], safe: [], unsafe: [], says: { safe: [], unsafe: [] } }

interface Props { line: Line | null; sample?: boolean; onDone: (run: Run) => void }

/** One run along a line of checks. Without a line it is practice: point at anything and say what it is. */
export function RunView({ line, sample = false, onDone }: Props) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [problem, setProblem] = useState('')
  const [opening, setOpening] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const [playing, setPlaying] = useState(false)

  const open = async (withVoice: boolean) => {
    setOpening(true); setProblem(''); setQuiet(!withVoice)
    loadPointer()
    const video = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, devices = navigator.mediaDevices as MediaDevices | undefined // browsers inside other apps have none
    try {
      const both = () => devices!.getUserMedia({ video, audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), eyes = () => devices!.getUserMedia({ video })
      setStream(await (withVoice ? both().catch((e: unknown) => { if (!withoutVoice(e)) throw e; setQuiet(true); return eyes() }) : eyes()))
    } catch (e) { setProblem(cameraProblem(e, withVoice, Boolean(devices?.getUserMedia))) }
    setOpening(false)
  }
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream])
  // The small model for the finger is fetched while the person reads. The large one for the voice waits for their yes.
  useEffect(() => { if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData !== true) loadPointer() }, [])

  if (stream || playing) return <Live stream={stream} line={line} quiet={quiet} onDone={onDone} />
  return (
    <main className="gate">
      <Bar />
      <div className="gate-pic"><img src={`/art/gate-${sample ? 'sample' : line ? 'home' : 'any'}.webp`} alt="" /></div>
      <div className="gate-words">
        <h1>{sample ? 'A sample run' : line ? line.name : 'Point at anything'}</h1>
        {sample ? (
          <>
            <p>No camera needed. This is the real app, working live on a recording. Something is wrong at the first stop, so see if Yosh notices.</p>
            <ul className="facts"><li>The arm is a 3D model, the photos are real, and the voice is a computer’s. Everything else happens now.</li><li>Turn your sound on. The first time, it loads about 40 MB.</li></ul>
            <div className="gate-go"><button className="btn" onClick={() => { loadPointer(); setPlaying(true) }}>Start the sample</button></div>
          </>
        ) : (
          <>
            <p>{line ? 'Walk to each thing. Point at it with a finger of your free hand, and say the words on the sign.' : 'Your cup, your shoe, a door. Point at it with one finger and say what it is.'}</p>
            <ul className="facts">
              <li>Your finger and your voice are read on this device.</li>
              <li>One photo per check goes to an AI service, Adaption, that looks for a flame, running water or an open door. Yosh doesn’t keep it.</li>
              <li>The first time, it loads about 40 MB.</li>
            </ul>
            <div className="gate-go">
              {problem && <p className="wrong" role="alert">{problem}</p>}
              <button className="btn" disabled={opening} onClick={() => void open(true)}>{opening ? 'Starting…' : 'Turn on camera and microphone'}</button>
              <button className="link" disabled={opening} onClick={() => void open(false)}>Use the camera only, and tap instead of talking</button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

type Action = CheckEvent | { type: 'next' }
const reduce = (s: CheckState, a: Action): CheckState => (a.type === 'next' ? start(s.attempt) : step(s, a))

/** Without a stream, short recordings stand in for the camera and the microphone. */
function Live({ stream, line, quiet, onDone }: { stream: MediaStream | null; line: Line | null; quiet: boolean; onDone: (r: Run) => void }) {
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
      // Short words are often misheard, even as nothing at all. With a finger on something every sound counts, and the picture decides.
      const s = practiceStation(h.text)
      if (!s && !touching.current) return
      spoken.current = { id: h.id, text: h.text, name: s?.name ?? '' }
      setNamed(s); call('match')
      return
    }
    const byFit = chooseCall(kinds.kinds, h.fit, h.best), byText = judgeCall(h.text, stations[index]!)
    call(byFit === 'contradiction' || byText === 'contradiction' ? 'contradiction' : byFit === 'match' || byText === 'match' ? 'match' : 'none')
  }, [line, kinds, call, stations, index])
  const spoken = useRef<{ id: number; text: string; name: string } | null>(null), touching = useRef(false)
  const speaker = useRef<{ ctx: AudioContext; out: GainNode } | null>(null)
  const ears = useMemo(() => {
    if (!stream) return (ctx: AudioContext) => { const out = ctx.createGain(); out.connect(ctx.destination); speaker.current = { ctx, out }; return out }
    return quiet || stream.getAudioTracks().length === 0 ? null : (ctx: AudioContext) => ctx.createMediaStreamSource(stream)
  }, [stream, quiet])
  const { status, again, compare } = useVoice(ears, () => (line ? kinds.list : []), onHeard)
  useSample(stream ? null : clipFor(station.id, looks), video, speaker, status.state !== 'loading' && state.phase !== 'stopped')

  const awake = usePointer(video, state.phase === 'ready', (on, target) => {
    setFinger(target); touching.current = target !== null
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
    const look = station.camera === 'no' ? Promise.resolve({ verdict: 'unsure' as const, seen: '' }) : lookAt(snapshot(video.current, state.target, 640, true), station.claim || 'something', line ? 'check' : 'name')
    void look.then(async (l) => {
      const s = spoken.current
      if (!line && l.verdict !== 'yes' && s) { // the camera says what it sees; now the speech model says whether the sound could have been that
        const c = compareWith(l.seen, s.text, s.name), h = c && (await compare(s.id, c.phrases)), word = c && h && settle(c, h.fit, h.best)
        if (word && !gone) { setNamed(something(word)); l = { ...l, verdict: 'yes' } }
      }
      if (!gone) send({ type: 'look', attempt, verdict: l.verdict, seen: l.seen, t: performance.now() })
    })
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.attempt])

  useEffect(() => {
    if (state.phase === 'stopped') play(line ? 'stop' : 'point')
    if (state.phase !== 'stamped') return
    play('stamp')
    const stamp: Mark = { station: station.id, name: station.name, call: station.call, at: Date.now(), agreed: Boolean(state.agreed), seen: state.seen ?? '', photo: photo.current }
    if (line) { run.current.stamps = [...run.current.stamps, stamp]; if (stream) saveRun(run.current) }
    const timer = window.setTimeout(() => {
      if (line && index + 1 >= stations.length) { play('depart'); onDone(run.current); return }
      if (line) setIndex((i) => i + 1); else { setNamed(null); spoken.current = null; setPractised((n) => n + 1) }
      setHeard(''); setFinger(null); setLooks(0); send({ type: 'next' })
    }, 2100)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase])

  const said = state.calledAt !== undefined || state.phase === 'looking' || state.phase === 'stamped'
  const pointed = state.phase !== 'ready' ? state.reason !== 'said' || pointing : pointing
  const thing = station.name.toLowerCase()
  // On a slow connection the voice model takes a while. Nobody has to wait for it: the call can be tapped until it's here.
  const [slow, setSlow] = useState(false)
  useEffect(() => { if (status.state !== 'loading') { setSlow(false); return } const timer = window.setTimeout(() => setSlow(true), 4000); return () => window.clearTimeout(timer) }, [status.state])
  const canTap = quiet || status.state === 'failed' || (slow && stream !== null)
  const message =
    state.phase === 'looking' ? 'Looking where you pointed…'
    : state.phase === 'stamped' ? (state.agreed ? (line ? 'Yosh! It looks right to me too.' : `Yosh! That’s your ${thing}.`) : state.overruled || station.camera === 'no' ? 'Yosh! Stamped on your word.' : 'Stamped on your word. I couldn’t tell from here.')
    : !awake && !said ? 'One moment, getting ready.'
    : pointed && !said ? (canTap ? 'Good. Now the call.' : line ? `Now say “${station.call}!”` : 'Now say what it is.')
    : said ? 'I heard you. Now point at it.'
    : line ? `Point at the ${thing}.` : 'Point at something.'
  const stopped = state.phase === 'stopped', stamped = state.phase === 'stamped'

  return (
    <main className={`run is-${state.phase}${stream ? '' : ' clip'}`} data-stop={index + 1}>
      <video ref={video} playsInline muted className={mirrored ? 'mirrored' : ''} />
      {finger && state.phase === 'ready' && <Ring video={video.current} at={finger} mirrored={mirrored} />}
      <a className="leave" href="#/" aria-label="Leave this run"><CloseIcon /></a>
      <div className="run-top">
        <StationSign id={station.id} name={line ? station.name : named ? named.name[0]!.toUpperCase() + named.name.slice(1) : 'Anything'} prev={line ? stations[index - 1]?.name : undefined} next={line ? stations[index + 1]?.name : undefined} light={stamped ? 'green' : 'red'} />
      </div>
      {stamped && <div className="run-stamp lands"><Stamp call={line ? station.call : station.name} at={Date.now()} agreed={Boolean(state.agreed)} /></div>}
      {stopped ? (
        <section className={`halt${line ? '' : ' mild'}`}>
          <h2 role="alert">{line ? 'Stop.' : 'Not quite.'}</h2>
          <p>{!line ? `I see ${state.seen || 'something else'}. ${named ? `I heard “${named.name}”.` : 'I didn’t catch what you said.'}`
            : state.reason === 'said' ? `You said it isn’t safe. Fix the ${thing} first, then check it again.` : `I see ${state.seen || 'something that doesn’t look safe'}.`}</p>
          <button className="btn plain-btn" onClick={() => { setNamed(null); spoken.current = null; setHeard(''); setLooks((n) => n + 1); send({ type: 'again' }) }}>{!line ? 'Try again' : stream ? 'Look again' : 'Turn it off and look again'}</button>
          {state.reason === 'seen' && line && stream && <button className="link" onClick={() => send({ type: 'overrule' })}>The camera is wrong. Stamp it on my word</button>}
        </section>
      ) : (
        <section className="cue">
          <p className="cue-say" aria-live="assertive"><span>{message}</span></p>
          <ol className="lamps">
            <Bulb on={pointed} label="Point" />
            <Bulb on={said} label="Say" />
            <Bulb on={stamped && Boolean(state.agreed)} busy={state.phase === 'looking'} unsure={stamped && !state.agreed} label="See" />
          </ol>
          {state.phase === 'ready' && canTap && line && <button className="btn plain-btn" onClick={() => call('match')}>Tap to say “{station.call}”</button>}
          {state.phase === 'ready' && canTap && !line && <NameIt onName={(name) => { const s = practiceStation(name); if (s) { spoken.current = null; setNamed(s); call('match') } }} />}
          {state.phase === 'ready' && status.state === 'failed' && <button className="link" onClick={again}>Try to listen again</button>}
          {!(state.phase === 'ready' && canTap && !slow) && <p className="cue-ear">{state.phase !== 'ready' ? ' ' : status.state === 'off' ? 'Getting ready to listen' : status.state === 'loading' ? `Getting ready to listen, ${Math.round(status.done * 100)}%` : heard ? `I heard “${heard.replace(/[.!?]+$/, '')}”` : practised && !line ? `Listening. ${practised} so far.` : 'Listening'}</p>}
        </section>
      )}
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
  return <span className="ring" style={{ translate: `${video.offsetLeft + x}px ${video.offsetTop + y}px` }} />
}

/** A glass lamp from the hallway's signals. Its words change with it, so the light is never the only sign. */
function Bulb({ on, busy, unsure, label }: { on: boolean; busy?: boolean; unsure?: boolean; label: string }) {
  const lit = busy || unsure ? 'amber' : on ? 'green' : 'off'
  return <li className={busy ? 'busy' : ''}><span className="bulb">{(['off', 'green', 'amber'] as const).map((l) => <img key={l} src={`/art/bulb-${l}.webp`} alt="" className={l === lit || l === 'off' ? 'on' : ''} />)}</span>{label}<span className="sr">{busy ? ': looking' : unsure ? ': not sure' : on ? ': done' : ': waiting'}</span></li>
}

function NameIt({ onName }: { onName: (t: string) => void }) {
  const [t, setT] = useState('')
  return (
    <form className="say-it" onSubmit={(e) => { e.preventDefault(); onName(t) }}>
      <label htmlFor="thing">What is it?</label>
      <div><input id="thing" value={t} onChange={(e) => setT(e.target.value)} autoComplete="off" placeholder="Cup" /><button className="btn plain-btn">Call it</button></div>
    </form>
  )
}
