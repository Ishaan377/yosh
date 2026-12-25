// Uses the whole app the way a thumb does: every tap goes to a point on the screen, never "through" to a button.
// At each step it checks that nothing lies on top of a button and that nothing is cut off. The AI's answers are played back, so it costs nothing.
// node scripts/thumb.mjs <folder for pictures> [phone]        CAM=<folder with home.mjpeg and home.wav> for a pretend camera
import { chromium, devices, webkit } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const [out = 'test-results/thumb', only] = process.argv.slice(2), U = process.env.BASE ?? 'http://localhost:4310', CAM = process.env.CAM; mkdirSync(out, { recursive: true })
const camera = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(CAM ? [`--use-file-for-fake-video-capture=${CAM}/home.mjpeg`, `--use-file-for-fake-audio-capture=${CAM}/home.wav`] : [])]
const small = (d, width, height) => ({ ...devices[d], viewport: { width, height }, screen: { width, height } })
const PHONES = { pixel: [chromium, devices['Pixel 7']], 'small-android': [chromium, small('Pixel 7', 360, 560)], 'android-sideways': [chromium, small('Pixel 7', 800, 360)], iphone: [webkit, devices['iPhone 15']], 'iphone-se': [webkit, small('iPhone 15', 320, 460)], 'iphone-sideways': [webkit, small('iPhone 15', 734, 343)] }

/** Does the person see why it didn't work, without scrolling and without anything on top of it? */
async function told(p, words, wrong) {
  const r = await p.evaluate(() => { const e = document.querySelector('[role=alert]'); if (!e) return null; const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { text: e.textContent, seen: b.top >= 0 && b.bottom <= innerHeight && (t === e || e.contains(t)) } })
  if (!r) wrong.push('no message when the camera does not start'); else if (!words.test(r.text)) wrong.push(`unexpected message: ${r.text}`); else if (!r.seen) wrong.push('the message about the camera is hidden')
}

async function walk(name, [engine, how]) {
  const chrome = engine === chromium, b = await engine.launch(chrome ? { channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', ...camera] } : {}), c = await b.newContext({ ...how, ...(chrome ? { permissions: ['camera', 'microphone'] } : {}) }), p = await c.newPage(), wrong = [], done = []; let n = 0, where = ''
  p.on('pageerror', (e) => wrong.push(`${where}: ERROR ${e.message.slice(0, 120)}`))
  let looks = 0, verdicts = []; await p.route('**/api/look', (r) => { looks++; return r.fulfill({ json: { verdict: verdicts.shift() ?? 'yes', seen: 'black stove burner, no flame' } }) })
  await p.route('**/api/line', (r) => r.fulfill({ json: { name: 'Shop closing', stops: [{ name: 'Back door', call: 'Back door locked', opposite: 'Back door open', claim: 'The door is closed.', camera: 'yes' }, { name: 'Cash drawer', call: 'Cash drawer shut', opposite: 'Cash drawer open', claim: 'The drawer is shut.', camera: 'yes' }] } }))
  /** Everything that can be tapped on this screen: is it free, big enough and fully on the screen? */
  const check = async (step) => {
    where = step
    for (const w of await p.evaluate(() => {
      const bad = [], W = innerWidth, H = innerHeight, fixed = document.querySelector('.run, .test')
      if (document.documentElement.scrollWidth > W + 1) bad.push(`scrolls sideways by ${document.documentElement.scrollWidth - W}`)
      for (const e of document.querySelectorAll('a, button, input, textarea')) {
        const r = e.getBoundingClientRect(); let o = 1, hid = false; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); o *= +s.opacity; if (s.visibility === 'hidden' || s.display === 'none') hid = true }
        if (hid || o < 0.05 || r.width < 2 || e.disabled || e.closest('.sr')) continue
        const what = `"${(e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 26)}"`, inText = getComputedStyle(e).display === 'inline'
        if (fixed && (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1)) bad.push(`${what} is cut off (${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)} of ${W}x${H})`)
        if (r.bottom < 4 || r.top > H - 4 || inText) continue
        if (r.width < 43.5 || r.height < 43.5) bad.push(`${what} is small, ${Math.round(r.width)}x${Math.round(r.height)}`)
        for (const [a, q] of [[0.5, 0.5], [0.12, 0.3], [0.88, 0.3], [0.12, 0.7], [0.88, 0.7]]) { const x = r.left + r.width * a, y = r.top + r.height * q; if (x < 0 || y < 0 || x >= W || y >= H) continue; const t = document.elementFromPoint(x, y); if (t && !e.contains(t) && !t.contains(e) && !t.closest('label') && !(t.closest('.gate-go'))) { bad.push(`${what} is covered by ${t.tagName}.${String(t.className).slice(0, 24)}`); break } }
      }
      for (const e of document.querySelectorAll('h1, h2, h3, p, li, label, span, strong, small')) { // words that run off the screen
        if (![...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) continue
        const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); let o = 1; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); o *= s.visibility === 'hidden' || s.display === 'none' ? 0 : +s.opacity }
        if (o < 0.05 || e.closest('.sr') || r.width < 2 || r.bottom < 0 || r.top > H) continue
        if (r.right > W + 1 || r.left < -1) bad.push(`the words "${e.textContent.trim().slice(0, 24)}" run off the side`); if (fixed && r.bottom > H + 1) bad.push(`the words "${e.textContent.trim().slice(0, 24)}" run off the bottom`)
      }
      return bad
    })) wrong.push(`${step}: ${w}`)
    await p.screenshot({ path: `${out}/${name}-${String(++n).padStart(2, '0')}-${step.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 70 }).catch(() => undefined)
  }
  /** One tap of a thumb, in the middle of the thing. */
  const tap = async (what, expect, wait = 9000) => {
    const l = typeof what === 'string' ? p.getByText(what, { exact: true }).locator('visible=true').first() : what
    try {
      await l.waitFor({ state: 'visible', timeout: wait }); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(250); const r = await l.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(350)
      if (expect) await (typeof expect === 'string' ? p.waitForFunction((h) => location.hash === h, expect, { timeout: 4000 }) : expect.first().waitFor({ state: 'visible', timeout: 12000 }))
      done.push(typeof what === 'string' ? what : String(l).replace(/.*'(.*)'.*/, '$1'))
    } catch (e) { wrong.push(`${where}: tapping ${typeof what === 'string' ? `"${what}"` : l} did nothing (${e.message.split('\n')[0].slice(0, 90)})`) }
  }
  const go = async (h) => { await p.goto(`${U}/#/${h}`); await p.waitForTimeout(500) }, button = (t) => p.getByRole('button', { name: t }), link = (t) => p.getByRole('link', { name: t }), has = (s) => p.locator(s)

  // ---- the front page
  await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(2500); await check('front page')
  await tap(link('Check my home'), '#/run'); await check('before the camera'); await tap(link('Yosh, home'), '#/')
  await tap(link('Watch a sample run').first(), '#/sample'); await check('before the sample'); await go(''); await tap(link('Why and how'), '#/how'); await check('why and how'); await go('')
  await tap(button(/Sound is on/), button(/Sound is off/)); await tap(button(/Sound is off/), button(/Sound is on/))
  const cdp = chrome ? await c.newCDPSession(p) : null, finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const drag = async (x0, y0, x1, y1) => { if (cdp) { await finger('touchStart', x0, y0); for (let k = 1; k <= 12; k++) { await finger('touchMove', x0 + ((x1 - x0) * k) / 12, y0 + ((y1 - y0) * k) / 12); await p.waitForTimeout(10) } await finger('touchEnd') } else await p.evaluate(([dy]) => scrollBy(0, dy), [y0 - y1]) }
  const { width: W, height: H } = p.viewportSize(); for (let i = 0; i < 2; i++) { await drag(W / 2, H * 0.8, W / 2, H * 0.25); await p.waitForTimeout(700) } await check('riding')
  for (const k of [0, 1, 2, 3]) { await tap(has('.ride-map li').nth(k).locator('button')); await p.waitForTimeout(3600); await check(`ride stop ${k + 1}`) }
  await tap(has('.ride-map .skip button')); await p.waitForTimeout(600); if ((await p.evaluate(() => Math.abs(document.querySelector('.who').getBoundingClientRect().top))) > 4) wrong.push('Skip does not land on "Who needs this?"')
  for (const s of ['.who', '.who figure', '.same-hand', '.lines', '.own', '.mornings', '.finger', '.foot']) { await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'start', behavior: 'instant' }), s); await p.waitForTimeout(400); await check(`page ${s}`) }
  if (cdp) { const r = await (async () => { await has('.cut').scrollIntoViewIfNeeded(); await p.waitForTimeout(2600); return has('.cut').boundingBox() })(), cut = () => p.evaluate(() => getComputedStyle(document.querySelector('.cut')).getPropertyValue('--cut')); await drag(r.x + r.width * 0.56, Math.min(H - 20, r.y + r.height / 2), r.x + r.width * 0.2, Math.min(H - 20, r.y + r.height / 2)); await p.waitForTimeout(200); const v = parseFloat(await cut()); if (!(v < 40)) wrong.push(`the train slider did not follow the finger (${v})`); else done.push('slider') }
  for (const [t, h] of [[/^Leaving home/, '#/run'], [/^Point at anything/, '#/practice'], [/^Watch a sample run No/, '#/sample']]) { await go(''); await tap(has('.lines').getByRole('link', { name: t }), h) }
  await go(''); await tap(button('going to bed'), link('Start this line')); await check('own line written'); await tap(link('Start this line'), '#/own'); await check('own line, before the camera'); await go(''); await tap(button('Remove it')); await tap(has('#wish')); await p.keyboard.type('leaving my shop'); await tap(button('Write my line'), link('Start this line')); await tap(button('Remove it'))
  await go(''); await tap(link('Take the 30-second test'), '#/test'); await check('the test, before'); await tap(button('Start the first morning'), button('All good, go'), 20000); await check('a morning'); for (let i = 0; i < 14; i++) await button('All good, go').tap({ timeout: 1500 }).catch(() => undefined); await has('.verdict').waitFor({ timeout: 25000 }).catch(() => wrong.push('the test has no end')); await p.waitForTimeout(500); await check('the test, after'); await tap(button('Try another fourteen'), button(/morning/)); await go('test')

  // ---- a sample run, start to finish
  await go('sample'); verdicts = ['no', 'yes', 'yes', 'yes', 'yes']; await tap(button('Start the sample')); await p.waitForTimeout(900); await check('sample running')
  for (let k = 0; k < 6; k++) {
    const s = await Promise.race([has('.is-stopped').waitFor({ timeout: 60000 }).then(() => 'stopped'), has('.ticket').waitFor({ timeout: 60000 }).then(() => 'ticket'), button(/^Tap to say/).waitFor({ timeout: 60000 }).then(() => 'tap')]).catch(() => 'nothing')
    if (s === 'tap') { if (!k) await check('sample, tapping instead of talking'); await tap(button(/^Tap to say/)); await p.waitForFunction(() => !document.querySelector('.is-ready'), null, { timeout: 25000 }).catch(() => undefined); await p.waitForTimeout(400); if (await has('.is-stopped').count()) k--, await p.waitForTimeout(100); else { await p.waitForTimeout(2300) } }
    if (await has('.is-stopped').count()) { await p.waitForTimeout(400); await check('stopped'); await tap(button(/look again/)) }
    if (s === 'nothing') { wrong.push('the sample run got stuck'); break } if (await has('.ticket').count()) break
  }
  await has('.ticket').waitFor({ timeout: 60000 }).catch(() => wrong.push('the sample run has no ticket')); await p.waitForTimeout(900); await check('arrived'); await tap(link('Check my home'), '#/run')

  // ---- the real thing
  if (chrome) {
    await tap(button(/^Use the camera only/), has('.run')); await p.waitForTimeout(1500); await check('camera only'); verdicts = ['no', 'yes', 'unsure', 'yes', 'yes']
    const stamped = async () => { await tap(button(/^Tap to say/), undefined, 20000); await p.waitForFunction(() => document.querySelector('.is-stamped, .is-stopped'), null, { timeout: 40000 }).catch(() => wrong.push(`${where}: no answer after tapping the call`)) }
    await stamped(); await p.waitForTimeout(400); await check('camera only, stopped'); await tap(button(/^The camera is wrong/), has('.is-stamped')); await check('stamped on my word'); await p.waitForTimeout(2300)
    for (let i = 0; i < 3; i++) { await stamped(); if (i < 2) await p.waitForTimeout(2500) } await has('.ticket').waitFor({ timeout: 20000 }).catch(() => wrong.push('no ticket after the real run')); await p.waitForTimeout(700); await check('real run, arrived')
    await tap(link('Done'), '#/'); await p.waitForTimeout(600); await check('back home, checked'); await tap(has('.answers button').first(), has('.proof')); await check('the proof'); await tap(link('Check again'), '#/run'); await go(''); await tap(button('Delete today’s record')); await tap(button('Tap again to delete it'), link('Check my home'))
    await go('practice'); await tap(button(/^Use the camera only/), has('.run')); await p.waitForTimeout(1200); await check('practice'); await tap(has('#thing')); await p.keyboard.type('Cup'); await tap(button('Call it')); await p.waitForTimeout(700); await tap(link('Leave this run'), '#/')
    await go('run'); await tap(button('Turn on camera and microphone'), has('.run')); await p.waitForTimeout(2500); await check('camera and microphone'); await p.setViewportSize({ width: H, height: W }); await p.waitForTimeout(700); await check('turned while checking'); await p.setViewportSize({ width: W, height: H }); await tap(link('Leave this run'), '#/')
  } else { await tap(button('Turn on camera and microphone')); await p.waitForTimeout(1200); await check('camera not available'); await told(p, /open the camera|blocked|found|start/, wrong) }
  if (chrome) { // a camera that was refused, a browser inside another app, and a very slow connection
    for (const [step, words, spoil] of [['camera refused', /blocked/, () => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError') } }], ['inside another app', /Chrome or Safari/, () => { Object.defineProperty(navigator, 'mediaDevices', { value: undefined }) }]]) {
      const c2 = await b.newContext(how), q = await c2.newPage(); await q.addInitScript(spoil); await q.goto(`${U}/#/run`); const r = await q.getByRole('button', { name: 'Turn on camera and microphone' }).boundingBox(); await q.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await q.waitForTimeout(700); where = step; await told(q, words, wrong); await q.screenshot({ path: `${out}/${name}-${String(++n).padStart(2, '0')}-${step.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 70 }); await c2.close()
    }
    const c3 = await b.newContext({ ...how, permissions: ['camera', 'microphone'] }), q = await c3.newPage(); await q.route('**/api/look', (r) => r.fulfill({ json: { verdict: 'yes', seen: 'black stove burner, no flame' } })); await q.route(/moonshine-tiny.*onnx$/, async (r) => { await new Promise((d) => setTimeout(d, 40_000)); await r.continue().catch(() => undefined) })
    await q.goto(`${U}/#/run`); await q.getByRole('button', { name: 'Turn on camera and microphone' }).tap(); const t0 = Date.now(), can = await q.getByRole('button', { name: /^Tap to say/ }).waitFor({ timeout: 15_000 }).then(() => true, () => false); await q.screenshot({ path: `${out}/${name}-${String(++n).padStart(2, '0')}-slow-connection.jpg`, type: 'jpeg', quality: 70 })
    if (!can) wrong.push('slow connection: nothing to do but wait'); else { await q.waitForTimeout(1500); await q.getByRole('button', { name: /^Tap to say/ }).tap(); await q.locator('.is-stamped').waitFor({ timeout: 25_000 }).then(() => done.push(`slow connection: first stamp after ${Math.round((Date.now() - t0) / 1000)} s`), () => wrong.push('slow connection: tapping the call did not lead to a stamp')) } await c3.close()
  }
  console.log(`${wrong.length ? 'LOOK' : 'ok  '} ${name} ${W}x${H}: ${done.length} taps worked, ${n} screens, ${looks} photo checks`, done.filter((d) => /slow/.test(d)).join('')); for (const w of new Set(wrong)) console.log('     -', w); await b.close()
}
await Promise.all(Object.entries(PHONES).filter(([k]) => !only || only.split(',').includes(k)).map(([k, v]) => walk(k, v).catch((e) => console.log('FAIL', k, e.message.split('\n')[0]))))
