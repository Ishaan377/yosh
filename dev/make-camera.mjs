// node dev/make-camera.mjs <scenes.json> <folder>    Writes one .mjpeg per scene for Chrome's pretend camera. Needs ffmpeg and `npm run dev`.
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
const [file, dir] = process.argv.slice(2), scenes = JSON.parse(readFileSync(file, 'utf8')), FPS = 15; // Chrome plays these files at 30 pictures a second, so each one is written twice
 mkdirSync(dir, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11'] })
await Promise.all(Object.entries(scenes).map(async ([name, s]) => {
  const p = await b.newPage(); await p.goto(`http://localhost:4310/dev/camera.html${s.tall ? '?tall' : ''}`); await p.waitForFunction(() => document.title === 'ready'); await p.evaluate((s) => window.setScene(s), s)
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'mjpeg', '-framerate', '30', '-i', '-', '-c:v', 'copy', '-f', 'mjpeg', `${dir}/${name}.mjpeg`], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let i = 0; i < FPS * (s.seconds ?? 9); i++) { const f = Buffer.from(await p.evaluate((t) => window.frame(t), i / FPS), 'base64'); ff.stdin.write(f); if (!ff.stdin.write(f)) await new Promise((r) => ff.stdin.once('drain', r)) }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await p.screenshot({ path: `${dir}/${name}.png` }); console.log(name)
}))
await b.close()
