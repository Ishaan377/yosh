// Rolls a mouse wheel and swipes a finger down the ride, and measures how far the picture really moves on screen.
// The page gets marker pictures instead of the rendered ones: a white bar whose place says which picture it is. So every frame can be read back.
// npm run dev, then: node scripts/smooth.mjs nudge | roll | pad | swipe
import { chromium } from 'playwright'
import { LENGTH, MOVED, PICTURES, STOPS } from '../src/core/ride.ts'

const URL_ = process.env.BASE ?? 'http://localhost:4310', b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,0', '--hide-scrollbars'] })
const marker = (i, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}"/><rect x="${(w * (40 + i * 1.6)) / 800}" width="${(w * 6) / 800}" height="${h}" fill="#fff"/></svg>`
const moved = (p) => { const i = Math.floor(p); return MOVED[i] + (MOVED[Math.min(PICTURES - 1, i + 1)] - MOVED[i]) * (p - i) }
const spread = (v) => { const s = [...v].sort((x, y) => x - y); return { least: +s[0].toFixed(1), middle: +s[s.length >> 1].toFixed(1), most: +s.at(-1).toFixed(1) } }

/** A page that writes down which picture it shows, in every frame. */
async function open(w, h, touch) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch }), p = await c.newPage()
  await p.route(/\/ride\/(wide|tall)\/\d+\.webp/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: marker(Number(/(\d+)\.webp/.exec(r.request().url())[1]), w, h) }))
  await p.goto(URL_, { waitUntil: 'load' }); await p.waitForTimeout(6000)
  await p.evaluate(() => {
    const c = document.querySelector('.ride-stage canvas'), pen = c.getContext('2d'); window.seen = []
    const look = (now) => {
      const d = pen.getImageData(0, c.height >> 1, c.width, 1).data; let sum = 0, n = 0
      for (let i = 0; i < c.width; i++) { const v = d[i * 4]; if (v > 8) { sum += v; n += v * (i + 0.5) } }
      window.seen.push([now, sum ? ((n / sum) * 800 / c.width - 43) / 1.6 : 0, scrollY]); requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  return p
}
const seen = (p) => p.evaluate(() => window.seen.splice(0))

/** How far the picture moves from frame to frame. */
function report(name, log) {
  const v = [], ride = log.filter(([, i]) => i > 1 && i < PICTURES - 2); let slow = 0, worst = [0]
  for (let k = 1; k < ride.length; k++) { const ms = ride[k][0] - ride[k - 1][0], px = moved(ride[k][1]) - moved(ride[k - 1][1]); if (ms > 34) slow++; v.push(px); if (px > worst[0]) worst = [px, ms, ride[k - 1][1], ride[k][1], ride[k][2] - ride[k - 1][2]] }
  if (!v.length) return console.log(`${name}: nothing seen`, JSON.stringify(log.slice(-2)))
  const s = [...v].sort((x, y) => x - y)
  console.log(`${name}: ${v.length} frames, ${slow} of them late. The picture moves ${s[s.length >> 1].toFixed(1)} px a frame, 95% under ${s[Math.floor(s.length * 0.95)].toFixed(1)}, most ${s.at(-1).toFixed(1)} (in ${worst[1].toFixed(0)} ms, picture ${worst[2].toFixed(1)} to ${worst[3].toFixed(1)}, page ${worst[4].toFixed(0)} px); frames going backwards: ${v.filter((x) => x < -0.6).length}`)
}

const what = process.argv[2] ?? 'nudge', p = what === 'swipe' ? await open(390, 844, true) : await open(1440, 810, false)
if (what !== 'swipe') await p.mouse.move(700, 400)
await seen(p)

if (what === 'nudge') { // one at a time
  const steps = [], pics = [], legs = [...STOPS.flatMap((s) => [s.from, s.to]), LENGTH], names = ['to the stove', 'at the stove', 'to the tap', 'at the tap', 'to the lamp', 'at the lamp', 'to the door', 'at the door', 'out'], took = names.map(() => 0); let last = 0, n = 0, before = 0
  while (n < 90) {
    await p.mouse.wheel(0, 100); await p.waitForTimeout(430); n++
    const [, i, y] = (await seen(p)).at(-1); if (y >= LENGTH) break
    took[legs.findIndex((e) => y <= e + 50)]++
    if (n > 1) { steps.push(moved(i) - last); pics.push(i - before) } last = moved(i); before = i
  }
  console.log('one nudge moves the picture (px)', JSON.stringify(spread(steps)), '| new pictures', JSON.stringify(spread(pics)), '| nudges in all', n, '|', names.map((x, i) => `${x} ${took[i]}`).join(', '))
}
if (what === 'roll') { for (let i = 0; i < 80; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(150) } report('rolling the wheel', await seen(p)) }
if (what === 'pad') { for (let i = 0; i < 330; i++) { await p.mouse.wheel(0, 24); await p.waitForTimeout(12) } report('two fingers on a trackpad', await seen(p)) }
if (what === 'swipe') { // a finger: 420 px in a sixth of a second, then the page glides on by itself
  const cdp = await p.context().newCDPSession(p), touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] }), log = []; let n = 0
  while (n < 40 && (await p.evaluate(() => scrollY < document.querySelector('.ride').offsetHeight - innerHeight - 4))) {
    await touch('touchStart', 660); for (let k = 1; k <= 14; k++) { await touch('touchMove', 660 - k * 30); await p.waitForTimeout(8) } await touch('touchEnd')
    await p.waitForTimeout(450); log.push(...(await seen(p))); n++
  }
  report(`${n} swipes of 420 px on a phone`, log)
}
await b.close()
