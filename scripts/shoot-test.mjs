// Plays the morning test and screenshots an ordinary morning, all four unsafe states, and both endings.
import { chromium } from '@playwright/test'
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome' })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), p = await c.newPage()
await p.goto('http://localhost:4310/#/test')
await p.evaluate(async () => {
  const [{ createElement: h }, { createRoot }, { Hall }] = await Promise.all([import('/node_modules/.vite/deps/react.js').then((m) => m.default ?? m), import('/node_modules/.vite/deps/react-dom_client.js').then((m) => m.default ?? m), import('/src/art/Hall.tsx')])
  const safe = { stove: 'safe', tap: 'safe', lamp: 'safe', door: 'safe' }, d = document.createElement('div')
  d.id = 'sheet'; d.style.cssText = 'position:fixed;inset:0;background:#fff;display:grid;grid-template-columns:1fr 1fr;gap:6px;z-index:99;align-content:start'
  document.body.append(d)
  createRoot(d).render([safe, { ...safe, stove: 'unsafe' }, { ...safe, tap: 'unsafe' }, { ...safe, lamp: 'unsafe' }, { ...safe, door: 'unsafe' }, safe].map((m, i) => h(Hall, { key: i, day: i, morning: m })))
})
await p.waitForTimeout(500); await p.screenshot({ path: out + '/halls.png' }); await p.evaluate(() => document.getElementById('sheet').remove())
for (const [name, key] of [['missed', ' '], ['caught', null]]) {
  await p.goto('http://localhost:4310/#/'); await p.goto('http://localhost:4310/#/test')
  await p.getByRole('button', { name: 'Start the first morning' }).click()
  await p.waitForTimeout(250); if (name === 'missed') await p.screenshot({ path: out + '/morning.png' })
  for (let i = 0; i < 14; i++) {
    const bad = await p.evaluate(() => Boolean(document.querySelector('.hall [fill="#2a7de1"], .hall [fill="#4fb0e8"], .hall [fill="#ffe08a"], .hall [fill="#8bd0f0"]')))
    await p.keyboard.press(key ?? (bad ? 's' : ' ')); await p.waitForTimeout(60)
  }
  await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${name}.png`, fullPage: true }); console.log(name, await p.locator('h1').innerText())
}
await b.close()
