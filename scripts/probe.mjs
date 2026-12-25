// Walks through every screen at eight sizes and measures what people often get wrong: text against the real pixels behind it,
// targets smaller than 44 pixels, sideways scrolling, missing descriptions, and errors.
// node scripts/probe.mjs          (needs `npm run dev`; SIZES=390x844,1280x800 picks sizes, YOSH_URL another address)
import { chromium } from '@playwright/test'
import { inflateSync } from 'node:zlib'
/** Reads the plain 8-bit PNGs that Chrome writes. */
const PNG = { sync: { read(buf) {
  let o = 8, w = 0, h = 0, n = 0; const parts = []
  while (o < buf.length) { const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = d[9] === 6 ? 4 : 3 } else if (type === 'IDAT') parts.push(d); o += 12 + len }
  const raw = inflateSync(Buffer.concat(parts)), row = w * n, px = Buffer.alloc(row * h), data = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)], s = y * (row + 1) + 1, q = y * row
    for (let x = 0; x < row; x++) { const a = x >= n ? px[q + x - n] : 0, b = y ? px[q + x - row] : 0, c = x >= n && y ? px[q + x - row - n] : 0; let v = raw[s + x]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c } px[q + x] = v & 255 } }
  for (let i = 0, j = 0; i < px.length; i += n, j += 4) { data[j] = px[i]; data[j + 1] = px[i + 1]; data[j + 2] = px[i + 2]; data[j + 3] = 255 }
  return { width: w, height: h, data } } } }
const base = process.env.YOSH_URL ?? 'http://localhost:4310', b = await chromium.launch({ channel: 'chrome', args: ['--hide-scrollbars'] }), found = new Map()
const at = Date.now() - 42 * 60_000, runs = [{ id: 'x', line: 'Leaving home', startedAt: at, stamps: [['stove', 'Stove off', true, 'black grate'], ['tap', 'Tap off', true, 'dry tap'], ['lamp', 'Lights off', true, 'unlit lamp'], ['door', 'Door locked', false, '']].map(([station, call, agreed, seen], i) => ({ station, name: call, call, at: at + i * 6000, agreed, seen })) }]
const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const note = (k, where) => { if (!found.has(k)) found.set(k, new Set()); found.get(k).add(where) }
async function look(p, where) {
  const info = await p.evaluate(() => {
    const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); let o = 1; for (let n = e; n && n !== document; n = n.parentElement) { const c = getComputedStyle(n); o *= +c.opacity; if (c.visibility === 'hidden' || c.display === 'none') return null } return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && o > 0.98 && s.clipPath !== 'inset(50%)' ? r : null }
    const text = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.data.trim() || !e || e.closest('.sr, svg, script, style')) continue; if (!seen(e)) continue; const g = document.createRange(); g.selectNodeContents(n); const c = getComputedStyle(e)
      for (const r of g.getClientRects()) if (r.width > 2 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(e.tagName) ) text.push({ t: n.data.trim().slice(0, 34), x: r.left, y: r.top, w: r.width, h: r.height, c: c.color, big: parseFloat(c.fontSize) >= 24 || (parseFloat(c.fontSize) >= 18.66 && +c.fontWeight >= 700) }) }
    const small = [...document.querySelectorAll('a, button, input')].flatMap((e) => { const r = seen(e); if (!r) return []; const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline'; return !inline && (r.width < 44 || r.height < 44) ? [`${e.tagName} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`] : [] })
    // Does a thumb reach it? Five points of every link, button and field have to belong to it, and not to something lying on top.
    const covered = [...document.querySelectorAll('a, button, input, textarea')].flatMap((e) => {
      const r = seen(e); if (!r || e.disabled || (e.tagName === 'A' && getComputedStyle(e).display === 'inline')) return []
      const on = [[0.5, 0.5], [0.15, 0.25], [0.85, 0.25], [0.15, 0.75], [0.85, 0.75]].map(([a, b]) => [r.left + r.width * a, r.top + r.height * b]).filter(([x, y]) => x > 0 && y > 0 && x < innerWidth && y < innerHeight).map(([x, y]) => document.elementFromPoint(x, y)).filter((t) => t && !e.contains(t) && !t.contains(e) && !t.closest('label'))
      return on.length ? [`${e.tagName} "${(e.textContent || e.id).trim().slice(0, 24)}" lies under ${on[0].tagName}.${String(on[0].className).slice(0, 20) || on[0].parentElement?.className}`] : []
    })
    const noAlt = [...document.images].filter((i) => !i.hasAttribute('alt')).length, h1 = document.querySelectorAll('h1').length
    return { text, small, covered, noAlt, h1, wide: document.documentElement.scrollWidth, title: document.title }
  })
  const wide = info.wide - p.viewportSize().width; if (wide > 0) note(`sideways scroll ${wide}px`, where); if (info.noAlt) note(`${info.noAlt} images without alt`, where); if (info.h1 !== 1) note(`${info.h1} h1 headings`, where); info.covered.forEach((s) => note(`covered: ${s}`, where)); info.small.forEach((s) => note('small target ' + s, where))
  const tag = await p.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; text-decoration-color: transparent !important; -webkit-text-fill-color: transparent !important; transition: none !important }' })
  const png = PNG.sync.read(await p.screenshot()); await tag.evaluate((e) => e.remove()); const k = png.width / p.viewportSize().width
  for (const t of info.text) {
    const m = t.c.match(/[\d.]+/g).map(Number), L = lum(...m), ls = []; for (let y = t.y + 2; y < t.y + t.h - 2; y += 2) for (let x = t.x; x < t.x + t.w; x += 3) { const i = (Math.floor(y * k) * png.width + Math.floor(x * k)) * 4; ls.push(lum(png.data[i], png.data[i + 1], png.data[i + 2])) }
    if (!ls.length) continue; const cs = ls.map((v) => (Math.max(L, v) + 0.05) / (Math.min(L, v) + 0.05)).sort((a, b) => a - b), worst = cs[Math.floor(cs.length * 0.05)]
    if (worst < (t.big ? 3 : 4.5)) note(`contrast ${worst.toFixed(1)} on "${t.t}"`, where)
  }
}
/** Until the page has stopped gliding and the ride has caught up. */
const rest = async (p) => { for (let y = -1, now = 0; y !== now; ) { y = now; await p.waitForTimeout(350); now = await p.evaluate(() => scrollY) } await p.waitForTimeout(600) }
const SIZES = (process.env.SIZES ?? '320x568,360x640,393x659,390x844,768x1024,844x390,1280x800,1920x1080').split(',').map((s) => s.split('x').map(Number)).map(([w, h]) => [w, h, w < 500 ? 2 : 1, w < 1000])
await Promise.all(SIZES.map(async ([w, h, d, m]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: m, hasTouch: m, permissions: ['camera', 'microphone'] }), p = await c.newPage(), n = `${w}x${h}`; p.on('pageerror', (e) => note('ERROR ' + e.message.slice(0, 120), n))
  await p.goto(base + '/'); await p.waitForTimeout(2600); await look(p, `${n} home`)
  for (let i = 0; i < 4; i++) { await p.evaluate((k) => document.querySelectorAll('.ride-map button')[k]?.click(), i); await rest(p); await look(p, `${n} stop ${i + 1}`) }
  for (const k of [6, 11, 28, 36, 48, 54, 69, 75, 89]) { await p.evaluate((k) => { const t = document.querySelector('.ride'); scrollTo(0, t.offsetTop + (k / 100) * (t.offsetHeight - innerHeight)) }, k); await p.waitForTimeout(700); await look(p, `${n} ${k}% of the ride`) }
  for (const s of ['.who', '.lines', '.same-hand', '.own', '.mornings', '.finger', '.score', '.foot']) { await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'start', behavior: 'instant' }), s); await p.waitForTimeout(350); await look(p, `${n} ${s}`) }
  for (const r of ['run', 'sample', 'practice', 'how', 'test']) { await p.goto(base + '/#/' + r); await p.waitForTimeout(700); await look(p, `${n} ${r}`) }
  await p.goto(base + '/#/test'); await p.getByRole('button', { name: 'Start the first morning' }).click({ timeout: 8000 }); await p.waitForTimeout(250); await look(p, `${n} morning`); for (let i = 0; i < 14; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(40) } await p.waitForTimeout(700); await look(p, `${n} verdict`)
  await p.evaluate((r) => localStorage.setItem('yosh-runs', JSON.stringify(r)), runs); await p.goto(base + '/#/'); await p.reload(); await p.waitForTimeout(700); await look(p, `${n} back`); await p.locator('.answers button').nth(1).click(); await p.waitForTimeout(300); await look(p, `${n} proof`)
  await c.close()
}))
for (const [k, v] of [...found].sort()) console.log(k, '|', [...v].slice(0, 5).join(', '), v.size > 5 ? `+${v.size - 5}` : '')
console.log(found.size, 'findings'); await b.close()
