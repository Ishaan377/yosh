// Screenshots of the still pages: node scripts/shoot.mjs <folder>
import { chromium } from '@playwright/test'
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome' })
const jobs = [['home-phone', '/', 390, 844], ['home-wide', '/', 1280, 800], ['how-phone', '/#/how', 390, 844], ['test-phone', '/#/test', 390, 844], ['before-phone', '/#/run', 390, 844]]
await Promise.all(jobs.map(async ([name, path, width, height]) => {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: width < 500, reducedMotion: 'reduce' }), p = await c.newPage(), errs = []
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto('http://localhost:4310' + path); await p.waitForTimeout(900)
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: true })
  const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  console.log(name, wide ? 'SIDEWAYS SCROLL' : 'fits', errs.length ? errs.slice(0, 3) : 'no errors')
}))
await b.close()
