// Practice mode: the camera sees what someone points at. Was that the word they said?
// Every recording is compared once with a picture of the right thing and once with a picture of something else, with the app's own code.
// node scripts/check-names.mjs <folder with list.json and .wav files> <out.json> [part/parts]
import { AutoProcessor, AutoTokenizer, cat, env, MoonshineForConditionalGeneration, Tensor } from '@huggingface/transformers'
import { readFileSync, writeFileSync } from 'node:fs'
import { scorePhrases } from '../src/core/fit.ts'
import { compareWith, settle } from '../src/core/names.ts'
import { practiceStation } from '../src/core/practice.ts'
const [dir, out, part = '0/1'] = process.argv.slice(2), [k, of] = part.split('/').map(Number)
env.allowRemoteModels = false; env.localModelPath = 'public/models/'
const model = await MoonshineForConditionalGeneration.from_pretrained('moonshine-tiny', { dtype: 'q8', device: 'cpu' }), tokenizer = await AutoTokenizer.from_pretrained('moonshine-tiny'), processor = await AutoProcessor.from_pretrained('moonshine-tiny')
/** The same scoring as src/core/listen.worker.ts. */
async function hear(audio, phrases) {
  const inputs = await processor(audio), { encoder_outputs: sound } = await model._prepare_encoder_decoder_kwargs_for_generation({ inputs_tensor: inputs.input_values, model_inputs: { ...inputs }, model_input_name: 'input_values', generation_config: { guidance_scale: null } })
  const o = await model.generate({ ...inputs, encoder_outputs: sound, max_new_tokens: 14 }), guess = Array.from(o.data, Number).filter((t) => t !== 1 && t !== 2)
  const text = guess.length ? tokenizer.decode(guess, { skip_special_tokens: true }) : '', list = typeof phrases === 'function' ? phrases(text) : phrases, wanted = [guess, ...list.map((p) => tokenizer.encode(p, { add_special_tokens: false }))].map((i) => [...i, 2]), steps = Math.max(...wanted.map((i) => i.length))
  const { logits } = await model({ ...inputs, encoder_outputs: cat(wanted.map(() => sound), 0), decoder_input_ids: new Tensor('int64', BigInt64Array.from(wanted.flatMap((i) => [1, ...i.slice(0, -1), ...Array(steps - i.length).fill(2)]).map(BigInt)), [wanted.length, steps]) })
  const [best, ...fit] = scorePhrases(logits.data, steps, logits.dims[2], wanted); return { text, best, fit, list }
}
/** Reads a 16-bit or float wav and brings it down to 16 kHz. */
function wav(file) {
  const b = readFileSync(file); let o = 12, rate = 24000, bits = 16, kind = 1, data
  while (o < b.length - 8) { const id = b.toString('latin1', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') { kind = b.readUInt16LE(o + 8); rate = b.readUInt32LE(o + 12); bits = b.readUInt16LE(o + 22) } if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1) }
  const n = data.length / (bits / 8), x = Float32Array.from({ length: n }, (_, i) => (kind === 3 ? data.readFloatLE(i * 4) : data.readInt16LE(i * 2) / 32768)), r = rate / 16000, m = Math.floor(n / r)
  return Float32Array.from({ length: m }, (_, i) => { const p = i * r, a = Math.floor(p); return (x[a] ?? 0) * (1 - p + a) + (x[a + 1] ?? 0) * (p - a) })
}
/** What the photo AI typically writes about each thing. */
const SEEN = { stove: 'a gas stove burner', tap: 'a chrome faucet', lights: 'a round ceiling light', door: 'a closed wooden door', cup: 'a white ceramic mug', phone: 'a black smartphone', bottle: 'a blue water bottle', shoe: 'a red running shoe', chair: 'a wooden chair', lamp: 'a brass desk lamp', keys: 'a bunch of keys', book: 'an open book', laptop: 'a silver laptop computer', plant: 'a green potted plant', bag: 'a brown leather handbag', glasses: 'a pair of glasses' }
const list = JSON.parse(readFileSync(`${dir}/list.json`, 'utf8')).filter((_, i) => i % of === k), all = Object.keys(SEEN), alike = [['lights', 'lamp']], rows = []
for (const [i, r] of list.entries()) {
  const others = all.filter((w) => w !== r.thing && !alike.some((p) => p.includes(w) && p.includes(r.thing))), other = others[(i * 7 + k) % others.length], x = wav(`${dir}/${r.f}`), row = { ...r, other }
  for (const [key, thing] of [['right', r.thing], ['wrong', other]]) { let c; const t = Date.now(), h = await hear(x, (text) => { c = compareWith(SEEN[thing], text, practiceStation(text)?.name ?? ''); return c.phrases }); row.heard = h.text; row.byText = practiceStation(h.text)?.name ?? ''; row[key] = settle(c, h.fit, h.best); row.ms = Date.now() - t; row.phrases = c.phrases.length }
  rows.push(row)
}
writeFileSync(out, JSON.stringify(rows)); console.log(rows.length)
