// Records the real app as picture sequences for the video.
// node film/capture.mjs <folder with pretend camera files> <output folder> <home|slip|flames|own|test ...>    (needs `npm start` or `npm run dev`)
import { chromium } from '@playwright/test'
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
const [cam, out, ...cases] = process.argv.slice(2), URL_ = process.env.YOSH_URL ?? 'http://localhost:4311', base = process.env.PROFILE
const pause = (ms) => new Promise((r) => setTimeout(r, ms)), WISH = process.env.WISH ?? 'locking up my grandmother’s house at night'
const PHONE = { width: 390, height: 844, scale: 2 }, LAPTOP = { width: 1440, height: 810, scale: 4 / 3 }, SHARP = { ...LAPTOP, scale: 2.4 } // the film zooms into this one

async function record(name, size, video, steps) {
  const dir = `${out}/${name}`, prof = `${out}/profile-${name}`; for (const d of [dir, prof]) rmSync(d, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); if (base && existsSync(base)) cpSync(base, prof, { recursive: true })
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...(video ? [`--use-file-for-fake-video-capture=${cam}/${video}.mjpeg`, `--use-file-for-fake-audio-capture=${cam}/${video}.wav`] : [])]
  const ctx = await chromium.launchPersistentContext(prof, { channel: 'chrome', viewport: null, permissions: ['camera', 'microphone'], args: [...args, `--force-device-scale-factor=${size.scale}`, '--hide-scrollbars'] }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 0, mobile: size === PHONE }) // records at full resolution
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' }); await p.clock.setFixedTime(new Date('2026-12-25T09:27:30-05:00')) // the narrator says 9:27
  const times = [], marks = {}; let t0 = 0; const mark = (k) => { marks[k] = +((Date.now() - t0) / 1000).toFixed(2) }
  const files = [] // Chrome says when each picture was taken, so a busy computer can't shift the timing
  const keep = (data, at) => { files.push(writeFile(`${dir}/${times.length}.jpg`, Buffer.from(data, 'base64'))); times.push(+at.toFixed(3)) }
  let late, timer // pictures closer together than 20 ms are skipped, but never the last one before things stand still
  cdp.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); const at = metadata.timestamp - t0 / 1000; clearTimeout(timer)
    if (!times.length || at - times.at(-1) >= 0.02) { late = undefined; keep(data, at); return }
    late = { data, at }; timer = setTimeout(() => { if (late) keep(late.data, late.at); late = undefined }, 60)
  })
  const go = async () => { t0 = Date.now(); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: name === 'test' ? 4 : 1 }) }
  try { await steps(p, go, mark) } catch (e) { console.log(name, 'stopped early:', e.message.split('\n')[0]) }
  await pause(400); await cdp.send('Page.stopScreencast').catch(() => {}); await Promise.all(files); await ctx.close(); rmSync(prof, { recursive: true, force: true }); writeFileSync(`${dir}/times.json`, JSON.stringify({ times, marks }))
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b); console.log(name, times.length, 'pictures, usual gap', gaps[gaps.length >> 1]?.toFixed(3), 'worst', gaps.at(-1)?.toFixed(2), JSON.stringify(marks))
}
const open = async (p, path) => { await p.goto(URL_ + path); await p.getByRole('button', { name: 'Turn on camera and microphone' }).click(); await p.locator('.run').waitFor(); await p.mouse.move(200, 330) }
const at = (p, stop, sel, ms = 50_000) => p.waitForFunction(([n, s]) => document.querySelector('.run')?.dataset.stop === String(n) && document.querySelector(s), [stop, sel], { timeout: ms })
const CASES = {
  // The whole line on a phone, the ticket, and then the question later in the day.
  home: () => record('home', PHONE, 'home', async (p, go, mark) => {
    await go(); await open(p, '/#/run'); mark('live')
    for (let i = 1; i <= 4; i++) { await at(p, i, '.ring'); mark(`ring${i}`); await at(p, i, '.is-looking').catch(() => {}); mark(`look${i}`); await at(p, i, '.is-stamped, .is-stopped'); mark(`stamp${i}`) }
    await p.locator('.ticket').waitFor(); mark('ticket'); await pause(900); await p.evaluate(() => document.querySelector('.ticket').scrollIntoView({ behavior: 'smooth', block: 'center' })); await pause(2600); await p.goto(URL_ + '/#/'); await p.locator('.answers').waitFor(); await pause(400); mark('home'); await pause(1500); await p.locator('.answers button').first().click(); mark('proof'); await pause(3500)
  }),
  slip: () => record('slip', PHONE, 'slip', async (p, go, mark) => { await go(); await open(p, '/#/run'); await p.locator('.ring').waitFor(); mark('ring'); await p.locator('.is-stopped').waitFor({ timeout: 40_000 }); mark('stop'); await pause(3500) }),
  // On a laptop, with the recording that needs no camera.
  flames: () => record('flames', LAPTOP, null, async (p, go, mark) => { await p.goto(URL_ + '/#/sample'); await p.mouse.move(700, 5); await p.getByRole('button', { name: 'Start the sample' }).click(); await go(); await p.locator('.ring').waitFor({ timeout: 40_000 }); mark('ring'); await p.locator('.is-looking').waitFor({ timeout: 40_000 }); mark('look'); await p.locator('.is-stopped').waitFor({ timeout: 20_000 }); mark('stop'); await pause(4500) }),
  own: () => record('own', SHARP, null, async (p, go, mark) => {
    await p.goto(URL_ + '/'); await pause(800); await p.evaluate(() => { const o = document.querySelector('.own'); scrollTo(0, o.offsetTop - (innerHeight - o.offsetHeight) / 2) }); await pause(500); await go(); await pause(500); mark('type'); await p.locator('#wish').click(); await p.keyboard.type(WISH, { delay: 46 }); mark('typed'); await pause(300)
    await p.getByRole('button', { name: 'Write my line' }).click(); mark('ask'); await p.locator('.own-result').waitFor({ timeout: 30_000 }); mark('line'); await pause(5000)
  }),
  // Somebody says "go" fourteen times.
  test: () => record('test', LAPTOP, null, async (p, go, mark) => {
    await p.goto(URL_ + '/#/test'); await p.getByRole('button', { name: 'Start the first morning' }).waitFor({ timeout: 20_000 }); await p.mouse.move(700, 5); await go(); await pause(500); mark('start'); await p.getByRole('button', { name: 'Start the first morning' }).click()
    for (let i = 0; i < 14; i++) { await pause(i < 2 ? 700 : 420); await p.keyboard.press('Space') } await p.locator('.verdict-pic i').waitFor(); mark('verdict'); await pause(4000)
  }),
}
for (const c of cases) await CASES[c]()
