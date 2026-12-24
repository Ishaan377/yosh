// Records the real app as picture sequences for the video.
// node film/capture.mjs <folder with pretend camera files> <output folder> <home|flames|slip|own ...>    (needs `npm start` or `npm run dev`)
import { chromium } from '@playwright/test'
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
const [cam, out, ...cases] = process.argv.slice(2), URL_ = process.env.YOSH_URL ?? 'http://localhost:4311', base = process.env.PROFILE
const END = '.is-stamped, .is-stopped', pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function record(name, video, steps) {
  const dir = `${out}/${name}`, prof = `${out}/profile-${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); rmSync(prof, { recursive: true, force: true }); if (base && existsSync(base)) cpSync(base, prof, { recursive: true })
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(video ? [`--use-file-for-fake-video-capture=${cam}/${video}.mjpeg`, `--use-file-for-fake-audio-capture=${cam}/${video}.wav`] : [])]
  const ctx = await chromium.launchPersistentContext(prof, { channel: 'chrome', viewport: null, permissions: ['camera', 'microphone'], args: [...args, '--force-device-scale-factor=2', '--hide-scrollbars'] }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 0, mobile: true }) // keeps the recording at twice the page size, so it stays sharp
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: process.env.ZONE ?? 'America/Chicago' })
  const times = [], marks = {}; let t0 = 0; const mark = (k) => { marks[k] = +((Date.now() - t0) / 1000).toFixed(2) }
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => { writeFileSync(`${dir}/${times.length}.jpg`, Buffer.from(data, 'base64')); times.push(+((Date.now() - t0) / 1000).toFixed(3)); void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
  const go = async () => { t0 = Date.now(); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92 }) }
  try { await steps(p, go, mark) } catch (e) { console.log(name, 'stopped early:', e.message.split('\n')[0]) }
  await cdp.send('Page.stopScreencast').catch(() => {}); await ctx.close(); rmSync(prof, { recursive: true, force: true }); writeFileSync(`${dir}/times.json`, JSON.stringify({ times, marks })); console.log(name, times.length, 'pictures', JSON.stringify(marks))
}
const open = async (p, path) => { await p.goto(URL_ + path); await p.getByRole('button', { name: 'Turn on camera and microphone' }).click(); await p.locator('.live').waitFor(); await p.mouse.move(200, 330) }
const ended = (p, n) => p.waitForFunction(([s, n]) => document.querySelector(s) && (!n || document.querySelector('.sign-count')?.textContent.startsWith(String(n))), [END, n], { timeout: 50_000 })
const CASES = {
  home: () => record('home', 'home', async (p, go, mark) => {
    await go(); await open(p, '/#/run'); mark('live')
    for (let i = 1; i <= 4; i++) { await p.waitForFunction((n) => document.querySelector('.sign-count')?.textContent.startsWith(String(n)) && document.querySelector('.ring'), i, { timeout: 40_000 }); mark(`ring${i}`); await p.locator('.is-looking').waitFor({ timeout: 40_000 }).catch(() => {}); mark(`look${i}`); await ended(p, i); mark(`stamp${i}`) }
    await p.locator('.ticket').waitFor(); mark('ticket'); await pause(2500); await p.getByRole('button', { name: 'Done' }).click(); await pause(300); mark('home')
    await p.evaluate(() => document.querySelector('.did').scrollIntoView({ behavior: 'smooth' })); await pause(1300); mark('did'); await p.locator('.answers button').first().click(); mark('proof'); await pause(3500)
  }),
  flames: () => record('flames', 'flames', async (p, go, mark) => { await go(); await open(p, '/#/run'); await p.locator('.ring').waitFor(); mark('ring'); await p.locator('.is-looking').waitFor({ timeout: 40_000 }); mark('look'); await ended(p); mark('stop'); await pause(3500) }),
  slip: () => record('slip', 'slip', async (p, go, mark) => { await go(); await open(p, '/#/run'); await p.locator('.ring').waitFor(); mark('ring'); await ended(p); mark('stop'); await pause(3500) }),
  own: () => record('own', null, async (p, go, mark) => {
    await p.goto(URL_ + '/'); await p.evaluate(() => document.querySelector('.own').scrollIntoView()); await pause(300); await go(); await pause(500); mark('type'); await p.locator('#wish').click(); await p.keyboard.type(process.env.WISH ?? 'Closing the chemistry lab', { delay: 70 }); mark('typed'); await pause(300)
    await p.getByRole('button', { name: 'Write my line' }).click(); mark('ask'); await p.locator('.own-line').waitFor({ timeout: 30_000 }); mark('line'); await p.evaluate(() => document.querySelector('.own-line').scrollIntoView({ behavior: 'smooth', block: 'center' })); await pause(3500)
  }),
}
for (const c of cases) await CASES[c]()
