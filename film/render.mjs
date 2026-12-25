// node film/render.mjs <out.mp4>                 the whole film (needs `npm run dev`, ffmpeg and film/assets/sound.wav)
// node film/render.mjs <out.png> 12.5 40 ...     single moments, for checking
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const [target, ...stills] = process.argv.slice(2), out = resolve(target ?? ''), FPS = 30, PAGES = Number(process.env.PAGES ?? 5), b = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] })
const open = async () => {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }), cdp = await p.context().newCDPSession(p); p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300)))
  await p.goto('http://localhost:4310/film/index.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 })
  return { p, shot: async (t) => { await p.evaluate((t) => window.seek(t), t); return Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: true })).data, 'base64') } }
}
if (out.endsWith('.png') && !stills.length) { console.log('Which moments?'); process.exit(1) }
if (stills.length) {
  const { shot } = await open(); for (const s of stills) writeFileSync(out.replace('.png', `-${s}.jpg`), await shot(Number(s))); await b.close(); process.exit(0)
}
const first = await open(), length = await first.p.evaluate(() => window.length_), total = Math.round(length * FPS), each = Math.ceil(total / PAGES), began = Date.now()
const parts = await Promise.all(Array.from({ length: PAGES }, async (_, k) => {
  const { shot } = k ? await open() : first, file = `${out}.${k}.mp4`
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let i = k * each; i < Math.min(total, (k + 1) * each); i++) if (!ff.stdin.write(await shot(i / FPS))) await once(ff.stdin, 'drain')
  ff.stdin.end(); await once(ff, 'close'); return file
}))
await b.close(); writeFileSync(`${out}.txt`, parts.map((f) => `file '${f.replaceAll('\\', '/')}'`).join('\n'))
const mix = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${out}.txt`, '-i', 'film/assets/sound.wav', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' })
await once(mix, 'close'); for (const f of [...parts, `${out}.txt`]) rmSync(f, { force: true }); console.log(`${total} pictures in ${Math.round((Date.now() - began) / 1000)} s`)
