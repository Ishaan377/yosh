// Fetches the speech model, 32 MB, into public/models. Runs by itself before `npm run dev` and `npm run build`, and does nothing if the files are there.
// Moonshine tiny by Useful Sensors (MIT), converted by onnx-community. Every file has to match its fingerprint, or it is not used.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
const FROM = 'https://huggingface.co/onnx-community/moonshine-tiny-ONNX/resolve/a6da1241cd305dcd64eab1edbd615f2bb9aabb95/', TO = 'public/models/moonshine-tiny/'
const FILES = {
  'config.json': '558e1e02069137c796ace1e50c48d8fe451f04a295929138e6bea885517f0edb',
  'generation_config.json': 'f9b3f711b57be7def2e50a8942f64f36ee0a55fad5b84ff93a687b6c5bcc1d44',
  'onnx/decoder_model_merged_quantized.onnx': 'eed87831c3a6103534aae7d47a5d485025c659a1323901513961c39fe8a1a367',
  'onnx/encoder_model_quantized.onnx': 'c6fc4b7bc5af75c0591fd157a1f3829b533d18e9769a888fd95a62e470dd4f4a',
  'preprocessor_config.json': 'fa43a7017ef85cd1d0fba0d9aae77c8adb16990ae6f11115631f41ec5d8aa679',
  'special_tokens_map.json': 'ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356',
  'tokenizer.json': '7b913404bdd039af4756783218af4440bc07fb7d6d8258d677e34f95b3ec416f',
  'tokenizer_config.json': 'edaee394565d428ea98a663ae7209cdcfeefc5585c42d7a570ff7c986df2cd15',
}
const print = (data) => createHash('sha256').update(data).digest('hex')
const missing = Object.keys(FILES).filter((f) => !existsSync(TO + f) || print(readFileSync(TO + f)) !== FILES[f])
if (missing.length) console.log('Fetching the speech model once (32 MB) …')
await Promise.all(missing.map(async (f) => {
  for (let tries = 1; ; tries++) {
    try {
      const answer = await fetch(FROM + f); if (!answer.ok) throw new Error(`${answer.status} ${answer.statusText}`)
      const data = Buffer.from(await answer.arrayBuffer()); if (print(data) !== FILES[f]) throw new Error('the file is not the one we expect')
      mkdirSync(dirname(TO + f), { recursive: true }); writeFileSync(`${TO + f}.part`, data); renameSync(`${TO + f}.part`, TO + f); return
    } catch (e) { if (tries >= 4) { console.error(`Could not fetch ${f} from huggingface.co: ${e.message}. Check the connection and try again.`); process.exit(1) } await new Promise((r) => setTimeout(r, 1500 * tries)) }
  }
}))
