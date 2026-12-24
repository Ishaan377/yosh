import { useCallback, useEffect, useRef, useState } from 'react'
import type { FromListener, Heard, ToListener } from '../core/listen.worker.ts'
import { createResampler } from '../core/resample.ts'
import { createSplitter } from '../core/voice.ts'

export type VoiceStatus = { state: 'off' } | { state: 'loading'; done: number } | { state: 'ready' } | { state: 'failed' }

let worker: Worker | undefined
const RATE = 16_000

/** Listens for short phrases and scores each one on this device against the phrases we expect. */
export function useVoice(stream: MediaStream | null, phrases: () => string[], onHeard: (h: Heard) => void) {
  const [status, setStatus] = useState<VoiceStatus>({ state: 'off' })
  const cb = useRef({ phrases, onHeard })
  cb.current = { phrases, onHeard }

  const load = useCallback(() => {
    if (worker) return
    setStatus({ state: 'loading', done: 0 })
    worker = new Worker(new URL('../core/listen.worker.ts', import.meta.url), { type: 'module' })
    worker.postMessage({ type: 'load' } satisfies ToListener)
  }, [])

  useEffect(() => {
    if (!stream || stream.getAudioTracks().length === 0) return
    load()
    const w = worker!
    let busy = false, id = 0, gone = false
    const onMessage = ({ data }: MessageEvent<FromListener>) => {
      if (data.type === 'progress') setStatus((s) => (s.state === 'ready' ? s : { state: 'loading', done: Math.max(data.done, s.state === 'loading' ? s.done : 0) }))
      if (data.type === 'ready') setStatus({ state: 'ready' })
      if (data.type === 'failed') { busy = false; setStatus((s) => (s.state === 'ready' ? s : { state: 'failed' })) }
      if (data.type === 'text') { busy = false; cb.current.onHeard(data) }
    }
    w.addEventListener('message', onMessage)
    w.postMessage({ type: 'load' } satisfies ToListener) // answers "ready" at once if it already is

    const ctx = new AudioContext(), resample = createResampler(ctx.sampleRate, RATE)
    void ctx.resume()
    const splitter = createSplitter(RATE, (audio) => {
      if (busy) return
      busy = true
      w.postMessage({ type: 'hear', id: ++id, audio, phrases: cb.current.phrases() } satisfies ToListener)
    })
    let node: AudioWorkletNode | undefined
    void ctx.audioWorklet.addModule('/tap-worklet.js').then(() => {
      if (gone) return
      node = new AudioWorkletNode(ctx, 'tap')
      node.port.onmessage = (e: MessageEvent<Float32Array>) => splitter.push(resample(e.data))
      ctx.createMediaStreamSource(stream).connect(node)
    }).catch(() => { if (!gone) setStatus({ state: 'failed' }) })
    return () => { gone = true; w.removeEventListener('message', onMessage); node?.disconnect(); void ctx.close() }
  }, [stream, load])

  return { status, load }
}
