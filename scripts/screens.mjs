// Takes the pictures for the README and the project page from the real app.
// node scripts/screens.mjs <folder with film/capture.mjs recordings> <output folder>       (needs `npm run dev`)
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
const [shots, out] = process.argv.slice(2), U = process.env.YOSH_URL ?? 'http://localhost:4310'; mkdirSync(out, { recursive: true }); mkdirSync('docs', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', args: ['--hide-scrollbars'] }), errors = []
const page = async () => { const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1.2 })).newPage(); p.on('pageerror', (e) => errors.push(e.message)); return p }
/** The recorded picture of the phone or the laptop at a certain moment. */
const moment = (name, mark, plus) => { const { times, marks } = JSON.parse(readFileSync(`${shots}/${name}/times.json`)); const t = marks[mark] + plus; let i = 0; while (i + 1 < times.length && times[i + 1] <= t) i++; return `data:image/jpeg;base64,${readFileSync(`${shots}/${name}/${i}.jpg`, 'base64')}` }
const phones = (list, w, h, k) => `<div style="position:fixed;inset:0;background:linear-gradient(#c6d1c1,#a9b8a5);display:flex;gap:${k * 60}px;align-items:center;justify-content:center">${list.map((s) => `<div style="height:${h}px;width:${(h - 20 * k) * 390 / 844 + 20 * k}px;border:${10 * k}px solid #0f1c16;border-radius:${54 * k}px;overflow:hidden;background:#0f1c16;box-shadow:0 ${30 * k}px ${50 * k}px -${16 * k}px #2b402f8c"><img src="${s}" style="width:100%;height:100%;object-fit:cover;border-radius:${44 * k}px"></div>`).join('')}</div>`
const three = [moment('home', 'stamp1', 0.6), moment('home', 'ticket', 2.8), moment('home', 'proof', 1.2)]
await Promise.all([
  (async () => {
    const p = await page(); await p.goto(U); await p.waitForTimeout(5000); await p.screenshot({ path: `${out}/1-cover.png` }); await p.screenshot({ path: 'docs/home.jpg', type: 'jpeg', quality: 88 })
    await p.evaluate(() => document.querySelectorAll('.ride-map button')[1].click()); await p.waitForTimeout(6500); await p.screenshot({ path: `${out}/4-ride.png` })
    await p.evaluate(() => { const s = document.querySelector('.who'); scrollTo(0, s.getBoundingClientRect().top + scrollY + (s.offsetHeight - innerHeight) / 2) }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/9-who-needs-this.png` })
    await p.evaluate(() => { const s = document.querySelector('.same-hand'); scrollTo(0, s.getBoundingClientRect().top + scrollY - 40) }); await p.waitForTimeout(3200); await p.screenshot({ path: `${out}/8-train-to-home.png` })
    await p.evaluate(() => document.querySelector('.finger').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/7-finger.png` })
  })(),
  (async () => {
    const p = await page(); await p.goto(U + '/#/test'); await p.getByRole('button', { name: 'Start the first morning' }).click({ timeout: 20_000 }); for (let i = 0; i < 14; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(60) } await p.locator('.verdict-pic i').waitFor(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/5-fourteen-mornings.png` })
  })(),
  (async () => {
    const p = await page(); await p.goto(U + '/#/sample'); await p.getByRole('button', { name: 'Start the sample' }).click(); await p.locator('.is-stopped').waitFor({ timeout: 50_000 }); await p.waitForTimeout(700); await p.mouse.move(5, 995); await p.screenshot({ path: `${out}/2-stop.png` }); await p.screenshot({ path: 'docs/stop.jpg', type: 'jpeg', quality: 86 })
  })(),
  (async () => {
    const p = await page(); await p.goto(U); await p.waitForTimeout(800); await p.evaluate(() => { const o = document.querySelector('.own'); scrollTo(0, o.offsetTop) }); await p.locator('#wish').fill('locking up my grandmother’s house at night'); await p.getByRole('button', { name: 'Write my line' }).click(); await p.locator('.own-result').waitFor({ timeout: 40_000 }); await p.waitForTimeout(1200); await p.mouse.move(5, 5); await p.screenshot({ path: `${out}/6-your-own-line.png` })
  })(),
  (async () => { const p = await page(); await p.setContent(phones(three, 1500, 900, 1)); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/3-phone.png` }); await p.screenshot({ path: 'docs/phone.jpg', type: 'jpeg', quality: 86 }) })(),
])
await b.close(); console.log(errors.length ? errors.join('\n') : 'done')
