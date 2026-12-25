/** Runs our pointing model away from the page, so the camera picture never stutters. Frames stay on this device. */
import * as ort from 'onnxruntime-web/wasm'
import { setUpRuntime } from './ort.ts'
import { readMaps, type Pointing } from './pointer.ts'
import { retry } from './retry.ts'

export type ToPointer = { type: 'load' } | { type: 'frame'; id: number; width: number; height: number; pixels: ArrayBuffer }
export type FromPointer = { type: 'ready' } | { type: 'failed'; why: string } | ({ type: 'point'; id: number; ms: number } & Pointing)

setUpRuntime(ort.env)
const post = (m: FromPointer) => (self as unknown as Worker).postMessage(m)
let session: Promise<ort.InferenceSession> | undefined

async function load(): Promise<ort.InferenceSession> {
  const s = await ort.InferenceSession.create('/models/pointer.onnx?2', { // the number makes browsers fetch a new model instead of keeping last week's
    executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  await s.run({ [s.inputNames[0]!]: new ort.Tensor('float32', new Float32Array(3 * 384 * 288), [1, 3, 288, 384]) }) // the first run is slow, so spend it here
  return s
}

async function look(s: ort.InferenceSession, width: number, height: number, pixels: Uint8ClampedArray): Promise<Pointing> {
  const n = width * height, rgb = new Float32Array(3 * n)
  for (let i = 0, j = 0; i < n; i++, j += 4) { rgb[i] = pixels[j]! / 255; rgb[n + i] = pixels[j + 1]! / 255; rgb[2 * n + i] = pixels[j + 2]! / 255 }
  const out = (await s.run({ [s.inputNames[0]!]: new ort.Tensor('float32', rgb, [1, 3, height, width]) }))[s.outputNames[0]!]!
  return readMaps(out.data as Float32Array, out.dims[3]!, out.dims[2]!)
}

self.onmessage = async ({ data }: MessageEvent<ToPointer>) => {
  try {
    const s = await (session ??= retry(load, [800, 2500]))
    if (data.type === 'load') return post({ type: 'ready' })
    const began = performance.now(), found = await look(s, data.width, data.height, new Uint8ClampedArray(data.pixels))
    post({ type: 'point', id: data.id, ms: performance.now() - began, ...found })
  } catch (e) { session = undefined; post({ type: 'failed', why: e instanceof Error ? e.message : String(e) }) }
}
