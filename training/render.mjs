// node training/render.mjs <folder> <count> [first seed] [usual|wide|hard|person|other]     (needs `npm run dev` running)
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
const [dir, n = '200', first = '1', kind = 'usual'] = process.argv.slice(2), PAGES = 6, rows = [], began = Date.now()
mkdirSync(dir, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11'] }); let next = 0
await Promise.all(Array.from({ length: PAGES }, async () => {
  const p = await b.newPage(); await p.goto('http://localhost:4310/training/render.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 })
  while (next < +n) {
    const from = +first + next; next += 20
    for (const r of await p.evaluate(([f, m, k]) => Array.from({ length: m }, (_, i) => window.make(f + i, k)).filter(Boolean), [from, Math.min(20, +first + +n - from), kind])) { writeFileSync(`${dir}/${r.seed}.webp`, Buffer.from(r.img, 'base64')); delete r.img; rows.push(r) }
  }
}))
writeFileSync(`${dir}/labels.json`, JSON.stringify(rows.sort((a, b) => a.seed - b.seed))); await b.close()
console.log(`${rows.length} pictures, ${rows.filter((r) => r.yes).length} pointing, ${((Date.now() - began) / 1000).toFixed(0)} s`)
