/**
 * On-device speech. The audio never leaves this browser tab.
 * Short calls such as "stove off" are hard to transcribe freely, so as well as the best guess we score how well
 * the sound fits each phrase we might expect, including the dangerous opposite.
 */
import { AutoProcessor, AutoTokenizer, cat, env, MoonshineForConditionalGeneration, Tensor, type PreTrainedModel, type PreTrainedTokenizer, type Processor } from '@huggingface/transformers'
import { scorePhrases } from './fit.ts'
import { setUpRuntime } from './ort.ts'
import { retry } from './retry.ts'

env.allowRemoteModels = false
env.allowLocalModels = true
env.localModelPath = '/models/'
setUpRuntime(env.backends.onnx as Parameters<typeof setUpRuntime>[0])
/** Moonshine tiny, 28 MB, served with the site. In our tests it understood these short calls as well as the model five times its size. */
const MODEL = 'moonshine-tiny'

export type ToListener = { type: 'load' } | { type: 'hear'; id: number; audio: Float32Array; phrases: string[] }
/** `fit` is the log-probability of each phrase given the sound; `best` is the same for the model's own free guess. */
export interface Heard { type: 'text'; id: number; text: string; best: number; fit: number[] }
export type FromListener = { type: 'progress'; done: number } | { type: 'ready' } | { type: 'failed'; why: string } | Heard

const post = (m: FromListener) => (self as unknown as Worker).postMessage(m)
interface Ear { model: PreTrainedModel; tokenizer: PreTrainedTokenizer; processor: Processor }
let ear: Promise<Ear> | undefined

async function load(): Promise<Ear> {
  const sizes = new Map<string, { loaded: number; total: number }>()
  const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status !== 'progress' || !p.file || !p.total) return
    sizes.set(p.file, { loaded: p.loaded ?? 0, total: p.total })
    let loaded = 0, total = 0
    for (const s of sizes.values()) { loaded += s.loaded; total += s.total }
    post({ type: 'progress', done: loaded / total })
  }
  const [model, tokenizer, processor] = await Promise.all([
    MoonshineForConditionalGeneration.from_pretrained(MODEL, { device: 'wasm', dtype: 'q8', progress_callback }),
    AutoTokenizer.from_pretrained(MODEL, { progress_callback }),
    AutoProcessor.from_pretrained(MODEL, { progress_callback }),
  ])
  const e = { model, tokenizer, processor } as Ear
  await hear(e, new Float32Array(16_000), ['warm up']) // the first run is slow, so spend it here
  return e
}

const START = 1, END = 2

/** The sound is encoded once; every phrase is then scored against it in a single batch. */
async function hear(e: Ear, audio: Float32Array, phrases: string[]): Promise<Omit<Heard, 'type' | 'id'>> {
  const inputs = (await e.processor(audio)) as Record<string, Tensor>
  const { encoder_outputs: sound } = (await e.model._prepare_encoder_decoder_kwargs_for_generation({
    inputs_tensor: inputs.input_values!, model_inputs: { ...inputs }, model_input_name: 'input_values', generation_config: { guidance_scale: null },
  } as never)) as { encoder_outputs: Tensor }
  const out = (await e.model.generate({ ...inputs, encoder_outputs: sound, max_new_tokens: 14 } as never)) as Tensor
  const guess = Array.from(out.data as BigInt64Array, Number).filter((t) => t !== START && t !== END)

  const wanted = [guess, ...phrases.map((p) => e.tokenizer.encode(p, { add_special_tokens: false }) as number[])].map((ids) => [...ids, END])
  const steps = Math.max(...wanted.map((ids) => ids.length))
  const decoder = wanted.flatMap((ids) => [START, ...ids.slice(0, -1), ...Array<number>(steps - ids.length).fill(END)])
  const { logits } = (await e.model({
    ...inputs,
    encoder_outputs: cat(wanted.map(() => sound), 0),
    decoder_input_ids: new Tensor('int64', BigInt64Array.from(decoder.map(BigInt)), [wanted.length, steps]),
  })) as { logits: Tensor }
  const [best, ...fit] = scorePhrases(logits.data as Float32Array, steps, logits.dims[2]!, wanted)
  return { text: guess.length ? e.tokenizer.decode(guess, { skip_special_tokens: true }) : '', best: best!, fit }
}

self.onmessage = async ({ data }: MessageEvent<ToListener>) => {
  try {
    // One dropped connection shouldn't cost the person their voice. If it still fails, the next request starts afresh.
    const e = await (ear ??= retry(load, [800, 2500]).catch((why: unknown) => { ear = undefined; throw why }))
    if (data.type === 'load') return post({ type: 'ready' })
    post({ type: 'text', id: data.id, ...(await hear(e, data.audio, data.phrases)) })
  } catch (err) {
    post({ type: 'failed', why: err instanceof Error ? err.message : String(err) })
  }
}
