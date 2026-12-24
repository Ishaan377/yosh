// Runs the real app from start to finish against a pretend camera and microphone, with the real on-device models and the live photo check.
// node scripts/pretend.mjs <folder with .mjpeg and .wav files> <output folder> [case ...]      (needs `npm run dev`)
import { chromium } from '@playwright/test'
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
const [cam, out, ...only] = process.argv.slice(2), URL_ = process.env.YOSH_URL ?? 'http://localhost:4310'
const END = '.is-stamped, .is-stopped'
const CASES = {
  flames: { path: '/#/run', want: 'is-stopped' }, // the right call, but the stove is still burning
  slip: { path: '/#/run', want: 'is-stopped' }, // "stove on!" said by mistake
  practice: { path: '/#/practice', video: 'home', audio: 'home', want: 'is-stamped' },
}
const [W, H] = (process.env.SIZE ?? '390x844').split('x').map(Number), phone = { viewport: { width: W, height: H }, deviceScaleFactor: W < 900 ? 2 : 1, permissions: ['camera', 'microphone'], channel: 'chrome' }
const args = (video, audio) => ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(video ? [`--use-file-for-fake-video-capture=${cam}/${video}.mjpeg`, `--use-file-for-fake-audio-capture=${cam}/${audio ?? video}.wav`] : [])]
mkdirSync(out, { recursive: true })

// Load both models once, then copy that browser profile for every case.
const base = `${out}/profile`
if (!existsSync(`${base}/ready`)) {
  const c = await chromium.launchPersistentContext(base, { ...phone, args: args() }), p = await c.newPage(); await p.goto(URL_ + '/#/practice')
  await p.getByRole('button', { name: 'Turn on camera and microphone' }).click(); await p.waitForFunction(() => /Listening|I heard/.test(document.querySelector('.cue')?.textContent ?? ''), null, { timeout: 100_000 }); await c.close(); mkdirSync(`${base}/ready`)
}
const run = async (name) => {
  const c = CASES[name], log = [], dir = `${out}/profile-${name}`; rmSync(dir, { recursive: true, force: true }); cpSync(base, dir, { recursive: true })
  const ctx = await chromium.launchPersistentContext(dir, { ...phone, args: args(c.video ?? name, c.audio) }), p = await ctx.newPage(), t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1)
  p.on('pageerror', (e) => log.push('PAGE ' + e.message.slice(0, 160))); p.on('console', (m) => m.type() === 'error' && log.push('CONSOLE ' + m.text().slice(0, 160)))
  p.on('response', async (r) => { if (r.url().endsWith('/api/look')) log.push(`${at()}s photo check ${r.status()} ${(await r.text().catch(() => '')).slice(0, 120)}`) })
  let ok = false
  try {
    await p.goto(URL_ + c.path); await p.getByRole('button', { name: 'Turn on camera and microphone' }).click(); await p.locator('.run').waitFor()
    await p.locator('.ring').waitFor({ timeout: 25_000 }); log.push(`${at()}s finger found`); await p.screenshot({ path: `${out}/${name}-1.png` })
    await p.waitForFunction((s) => document.querySelector(s), END, { timeout: 30_000 }); await p.waitForTimeout(450); await p.screenshot({ path: `${out}/${name}-2.png` })
    const got = await p.locator('.run').getAttribute('class'); ok = got.includes(c.want); log.push(`${at()}s ${got} | ${(await p.locator('.cue, .halt').innerText()).replace(/\s+/g, ' ').slice(0, 170)}`)
  } catch (e) { log.push(`${at()}s gave up: ${e.message.split('\n')[0]}`, (await p.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)); await p.screenshot({ path: `${out}/${name}-x.png` }).catch(() => {}) }
  await ctx.close(); rmSync(dir, { recursive: true, force: true }); return `${ok ? 'PASS' : 'FAIL'} ${name}\n   ${log.join('\n   ')}`
}
/** The whole home line, then the ticket, then "Did I really?". */
const whole = async () => {
  const log = [], dir = `${out}/profile-home`; rmSync(dir, { recursive: true, force: true }); cpSync(base, dir, { recursive: true })
  const ctx = await chromium.launchPersistentContext(dir, { ...phone, args: args('home', 'home') }), p = await ctx.newPage(), t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1); let ok = false
  p.on('pageerror', (e) => log.push('PAGE ' + e.message.slice(0, 160))); p.on('console', (m) => m.type() === 'error' && log.push('CONSOLE ' + m.text().slice(0, 160)))
  p.on('response', async (r) => { if (r.url().endsWith('/api/look')) log.push(`${at()}s photo check ${r.status()} ${(await r.text().catch(() => '')).slice(0, 120)}`) })
  try {
    await p.goto(URL_ + '/#/run'); await p.getByRole('button', { name: 'Turn on camera and microphone' }).click(); await p.locator('.run').waitFor()
    for (let i = 1; i <= 4; i++) {
      await p.waitForFunction(([s, n]) => document.querySelector(s) && document.querySelector('.run')?.dataset.stop === String(n), [END, i], { timeout: 45_000 }); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/home-${i}.png` })
      log.push(`${at()}s ${await p.locator('.sign-name').innerText()}: ${(await p.locator('.cue-say').innerText())}`); if (await p.locator('.is-stopped').count()) { await p.getByRole('button', { name: /Stamp it on my word/ }).click() }
    }
    await p.locator('.ticket').waitFor({ timeout: 15_000 }); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/home-5.png`, fullPage: true }); log.push(`${at()}s ${(await p.locator('.arrive-words').innerText()).replace(/\s+/g, ' ')}`)
    await p.getByRole('link', { name: 'Done' }).click(); await p.locator('.answers button').first().waitFor(); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/home-7.png` }); await p.locator('.answers button').first().click(); await p.locator('.proof img').waitFor(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/home-6.png` }); ok = true
  } catch (e) { log.push(`${at()}s gave up: ${e.message.split('\n')[0]}`, (await p.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)); await p.screenshot({ path: `${out}/home-x.png` }).catch(() => {}) }
  await ctx.close(); rmSync(dir, { recursive: true, force: true }); return `${ok ? 'PASS' : 'FAIL'} home\n   ${log.join('\n   ')}`
}
/** The sample run needs no camera or microphone at all: it is what a visitor sees. */
const sample = async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=user-gesture-required'] }), c = await b.newContext({ viewport: phone.viewport, deviceScaleFactor: phone.deviceScaleFactor }), p = await c.newPage(), log = [], t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1); let ok = false
  p.on('pageerror', (e) => log.push('PAGE ' + e.message.slice(0, 160))); p.on('console', (m) => m.type() === 'error' && log.push('CONSOLE ' + m.text().slice(0, 160)))
  p.on('response', async (r) => { if (r.url().endsWith('/api/look')) log.push(`${at()}s photo check ${r.status()} ${(await r.text().catch(() => '')).slice(0, 120)}`) })
  try {
    await p.goto(URL_); await p.getByRole('link', { name: /Watch a sample run/ }).first().click(); await p.screenshot({ path: `${out}/sample-0.png` }); await p.getByRole('button', { name: 'Start the sample' }).click()
    await p.locator('.is-stopped').waitFor({ timeout: 60_000 }); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/sample-1.png` }); log.push(`${at()}s ${(await p.locator('.cue, .halt').innerText()).replace(/\s+/g, ' ')}`)
    await p.getByRole('button', { name: /look again/ }).click()
    for (let i = 1; i <= 4; i++) { await p.waitForFunction((n) => document.querySelector('.is-stamped') && document.querySelector('.run')?.dataset.stop === String(n), i, { timeout: 40_000 }); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/sample-${i + 1}.png` }); log.push(`${at()}s ${await p.locator('.sign-name').innerText()}: ${await p.locator('.cue-say').innerText()}`) }
    await p.getByText('nothing was saved').waitFor({ timeout: 10_000 }); ok = (await p.evaluate(() => JSON.parse(localStorage.getItem('yosh-runs') ?? '[]').length)) === 0; log.push(`${at()}s ticket shown, nothing saved: ${ok}`)
  } catch (e) { log.push(`${at()}s gave up: ${e.message.split('\n')[0]}`, (await p.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 250)); await p.screenshot({ path: `${out}/sample-x.png` }).catch(() => {}) }
  await b.close(); return `${ok ? 'PASS' : 'FAIL'} sample\n   ${log.join('\n   ')}`
}
if (only.includes('sample')) { console.log(await sample()); only.splice(only.indexOf('sample'), 1); if (!only.length) process.exit(0) }
if (only.includes('home')) { console.log(await whole()); only.splice(only.indexOf('home'), 1); if (!only.length) process.exit(0) }
for (const r of await Promise.all((only.length ? only : Object.keys(CASES)).map(run))) console.log(r)
