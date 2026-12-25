// Serves the finished build the way Vercel will: same headers from vercel.json, same server functions.
// npm run build && npm start
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createServer as createSecureServer } from 'node:https'
import { extname, join, normalize } from 'node:path'
/** With CERT (a folder holding key.pem and cert.pem) it speaks HTTPS to the whole Wi-Fi: phones only lend their camera to secure pages. See scripts/phone.mjs. */
const CERT = process.env.CERT, DIST = process.env.DIST ?? 'dist', serve = CERT ? (f) => createSecureServer({ key: readFileSync(`${CERT}/key.pem`), cert: readFileSync(`${CERT}/cert.pem`) }, f) : createServer
const PORT = Number(process.env.PORT ?? 4311), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.onnx': 'application/octet-stream', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' }
const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8')), API = { '/api/look': '../api/look.ts', '/api/line': '../api/line.ts' }
serve(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  for (const h of headers) if (new RegExp(`^${h.source}$`).test(path)) for (const { key, value } of h.headers) res.setHeader(key, value)
  if (API[path]) {
    if (req.method !== 'POST') { res.statusCode = 405; return res.end() }
    const chunks = []; for await (const c of req) chunks.push(c)
    const { POST } = await import(API[path]), out = await POST(new Request(`http${CERT ? 's' : ''}://${req.headers.host}${path}`, { method: 'POST', headers: { host: req.headers.host, ...(req.headers.origin ? { origin: req.headers.origin } : {}) }, body: Buffer.concat(chunks) }))
    res.statusCode = out.status; out.headers.forEach((v, k) => res.setHeader(k, v)); return res.end(await out.text())
  }
  const file = join(DIST, normalize(path === '/' ? '/index.html' : path))
  if (!file.startsWith(normalize(DIST)) || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; return res.end('Not found') }
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream'); createReadStream(file).pipe(res)
}).listen(PORT, CERT ? '0.0.0.0' : undefined, () => console.log(process.env.HELLO ?? `http://localhost:${PORT}`))
