// How often is the photo check wrong? Sends labelled photos through the app's own server code, ring and all.
// node --env-file=.env.local scripts/check-eyes.mjs <folder with photos> <spots.json> <out.json>
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { POST } from '../api/look.ts'
import { STATIONS } from '../src/core/stations.ts'
const [photos, spotsFile, out] = process.argv.slice(2), spots = JSON.parse(readFileSync(spotsFile, 'utf8'))
const CLAIM = { stove: STATIONS.stove.claim, tap: STATIONS.tap.claim, lamp: STATIONS.lamp.claim, socket: STATIONS.plug.claim, door: STATIONS.door.claim, padlock: 'The padlock is locked shut.' }
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage()
/** The same shrinking and ring as src/core/camera.ts. */
const draw = (jpg, x, y) => p.evaluate(async ([jpg, x, y]) => {
  const im = new Image(); im.src = jpg; await im.decode()
  const k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
  const g = c.getContext('2d'), r = Math.min(c.width, c.height) * 0.14; g.drawImage(im, 0, 0, c.width, c.height)
  for (const [w, colour] of [[7, '#16233f'], [3.5, '#ffc91f']]) { g.lineWidth = w; g.strokeStyle = colour; g.beginPath(); g.arc(x * c.width, y * c.height, r, 0, Math.PI * 2); g.stroke() }
  return c.toDataURL('image/jpeg', 0.82)
}, [jpg, x, y])
const rows = [], began = Date.now(), pause = (ms) => new Promise((r) => setTimeout(r, ms)), GAP = Number(process.env.GAP ?? 5500)
// One photo at a time. Adaption allows about 25 calls a minute, and a slow answer costs two.
for (const s of spots) {
  const image = await draw('data:image/jpeg;base64,' + readFileSync(`${photos}/${s.file}`, 'base64'), s.x, s.y)
  let res, tries = 0, t = 0
  do { if (tries) await pause(25_000); t = Date.now(); res = await POST(new Request('http://x/api/look', { method: 'POST', body: JSON.stringify({ image, claim: CLAIM[s.thing] }) })) } while (res.status !== 200 && ++tries < 5)
  rows.push({ ...s, status: res.status, tries, ms: Date.now() - t, ...(await res.json()) }); await pause(Math.max(0, GAP - (Date.now() - t)))
}
await b.close(); writeFileSync(out, JSON.stringify(rows, null, 1))
const n = (truth, verdict) => rows.filter((r) => r.truth === truth && r.verdict === verdict).length, ms = rows.filter((r) => !r.tries).map((r) => r.ms).sort((a, z) => a - z)
console.log(`unsafe: called safe ${n('unsafe', 'yes')}, stopped ${n('unsafe', 'no')}, unsure ${n('unsafe', 'unsure')}`); console.log(`safe: confirmed ${n('safe', 'yes')}, wrongly stopped ${n('safe', 'no')}, unsure ${n('safe', 'unsure')}`)
console.log(`no answer ${rows.filter((r) => r.status !== 200).length}, needed another try ${rows.filter((r) => r.tries).length}, median ${ms[ms.length >> 1]} ms, took ${Math.round((Date.now() - began) / 1000)} s`)
for (const r of rows.filter((r) => (r.truth === 'unsafe') !== (r.verdict === 'no'))) console.log(`  ${r.thing} is ${r.truth}, said ${r.verdict ?? r.error}: ${r.seen ?? ''} (${r.title.slice(0, 50)})`)
console.log(rows.map((r) => `${r.thing}/${r.truth[0]}: ${r.seen}`).join(' | '))
