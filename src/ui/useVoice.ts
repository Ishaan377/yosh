import { useCallback, useEffect, useRef, useState } from 'react'
import type { FromListener, Heard, ToListener } from '../core/listen.worker.ts'
import { createResampler } from '../core/resample.ts'
import { retry } from '../core/retry.ts'
import { createSplitter } from '../core/voice.ts'

export type VoiceStatus = { state: 'off' } | { state: 'loading'; done: number } | { state: 'ready' } | { state: 'failed' }

let worker: Worker | undefined
const RATE = 16_000

/** Listens for short phrases and scores each one on this device against the phrases we expect. */
export function useVoice(input: ((ctx: AudioContext) => AudioNode) | null, phrases: () => string[], onHeard: (h: Heard) => void) {
  const [status, setStatus] = useState<VoiceStatus>({ state: 'off' }), [round, setRound] = useState(0)
  const cb = useRef({ phrases, onHeard }), sounds = useRef(new Map<number, Float32Array>()), waiting = useRef(new Map<number, (h: Heard) => void>())
  cb.current = { phrases, onHeard }

  const load = useCallback(() => {
    if (worker) return
    setStatus({ state: 'loading', done: 0 })
    worker = new Worker(new URL('../core/listen.worker.ts', import.meta.url), { type: 'module' })
    worker.postMessage({ type: 'load' } satisfies ToListener)
  }, [])

  useEffect(() => {
    if (!input) return
    load()
    const w = worker!
    let busy = false, id = 0, gone = false, deaf = false
    const onMessage = ({ data }: MessageEvent<FromListener>) => {
      if (deaf) return // the model may be ready, but no sound reaches it
      if (data.type === 'progress') setStatus((s) => (s.state === 'ready' ? s : { state: 'loading', done: Math.max(data.done, s.state === 'loading' ? s.done : 0) }))
      if (data.type === 'ready') setStatus({ state: 'ready' })
      if (data.type === 'failed') { busy = false; console.warn('Yosh can’t listen:', data.why); setStatus((s) => (s.state === 'ready' ? s : { state: 'failed' })) }
      if (data.type !== 'text') return
      const second = waiting.current.get(data.id)
      if (second) { waiting.current.delete(data.id); second(data) } else { busy = false; cb.current.onHeard(data) }
    }
    w.addEventListener('message', onMessage)
    w.postMessage({ type: 'load' } satisfies ToListener) // answers "ready" at once if it already is

    /** Without sound, the person can still tap the call instead of saying it. */
    const giveUp = (why: unknown) => { deaf = true; if (gone) return; console.warn('Yosh can’t listen:', why); setStatus({ state: 'failed' }) }
    let ctx: AudioContext
    try { ctx = new AudioContext() } catch (why) { giveUp(why); return () => w.removeEventListener('message', onMessage) }
    const resample = createResampler(ctx.sampleRate, RATE)
    void ctx.resume()
    const source = input(ctx)
    const splitter = createSplitter(RATE, (audio) => {
      if (busy) return
      busy = true; id++
      sounds.current.set(id, audio); sounds.current.delete(id - 5)
      w.postMessage({ type: 'hear', id, audio, phrases: cb.current.phrases() } satisfies ToListener)
    })
    let node: AudioWorkletNode | undefined
    void retry(async () => ctx.audioWorklet.addModule('/tap-worklet.js'), [400, 1500]).then(() => {
      if (gone) return
      node = new AudioWorkletNode(ctx, 'tap')
      node.port.onmessage = (e: MessageEvent<Float32Array>) => splitter.push(resample(e.data))
      source.connect(node)
    }).catch(giveUp)
    return () => { gone = true; w.removeEventListener('message', onMessage); node?.disconnect(); void ctx.close() }
  }, [input, load, round])

  /** Starts over, for example when the connection is back. */
  const again = useCallback(() => { setStatus({ state: 'loading', done: 0 }); setRound((n) => n + 1) }, [])
  /** Scores something that was said a moment ago against other phrases. */
  const compare = useCallback((id: number, list: string[]) => new Promise<Heard | null>((done) => {
    const audio = sounds.current.get(id)
    if (!worker || !audio) { done(null); return }
    const timer = window.setTimeout(() => { waiting.current.delete(-id); done(null) }, 6000)
    waiting.current.set(-id, (h) => { window.clearTimeout(timer); done(h) })
    worker.postMessage({ type: 'hear', id: -id, audio, phrases: list } satisfies ToListener)
  }), [])
  return { status, load, again, compare }
}
