import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPointingSense, fitFrame, type Spot } from '../core/pointer.ts'
import type { FromPointer, ToPointer } from '../core/pointer.worker.ts'

let worker: Worker | undefined
const tell = (w: Worker, m: ToPointer, move: Transferable[] = []) => w.postMessage(m, move)

/** Starts loading the pointing model. Safe to call early and often. */
export function loadPointer(): Worker {
  if (!worker) { worker = new Worker(new URL('../core/pointer.worker.ts', import.meta.url), { type: 'module' }); tell(worker, { type: 'load' }) }
  return worker
}

/** Looks at the camera up to 15 times a second and reports whether a finger is pointing, and at what. Returns whether the model has arrived, because until then pointing does nothing. */
export function usePointer(video: RefObject<HTMLVideoElement | null>, active: boolean, onPoint: (on: boolean, target: Spot | null) => void): boolean {
  const [awake, setAwake] = useState(false)
  const report = useRef(onPoint)
  report.current = onPoint
  useEffect(() => {
    if (!active) return
    const w = loadPointer(), small = document.createElement('canvas'), pen = small.getContext('2d', { willReadFrequently: true })!, sense = createPointingSense()
    let stop = false, timer = 0, id = 0, sent = 0
    const next = () => {
      if (stop) return
      const v = video.current
      if (!v || v.readyState < 2 || !v.videoWidth) { timer = window.setTimeout(next, 100); return }
      const { width, height } = fitFrame(v.videoWidth, v.videoHeight)
      if (small.width !== width || small.height !== height) { small.width = width; small.height = height }
      pen.drawImage(v, 0, 0, width, height)
      const { buffer } = pen.getImageData(0, 0, width, height).data
      sent = performance.now(); tell(w, { type: 'frame', id: ++id, width, height, pixels: buffer as ArrayBuffer }, [buffer as ArrayBuffer])
    }
    const hear = ({ data }: MessageEvent<FromPointer>) => {
      if (data.type === 'failed') { report.current(false, null); if (!stop) timer = window.setTimeout(next, 2000); return }
      setAwake(true)
      if (data.type !== 'point' || data.id !== id) return
      const target = sense(data, performance.now())
      report.current(target !== null, target)
      timer = window.setTimeout(next, Math.max(0, 66 - (performance.now() - sent)))
    }
    w.addEventListener('message', hear)
    next()
    return () => { stop = true; window.clearTimeout(timer); w.removeEventListener('message', hear) }
  }, [active, video])
  return awake
}
