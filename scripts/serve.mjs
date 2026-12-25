// Serves the finished build the way Vercel will: same headers from vercel.json, same server functions.
// npm run build && npm start
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
const PORT = Number(process.env.PORT ?? 4311), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.onnx': 'application/octet-stream', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' }
const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8')), API = { '/api/look': '../api/look.ts', '/api/line': '../api/line.ts' }
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  for (const h of headers) if (new RegExp(`^${h.source}$`).test(path)) for (const { key, value } of h.headers) res.setHeader(key, value)
  if (API[path]) {
    if (req.method !== 'POST') { res.statusCode = 405; return res.end() }
    const chunks = []; for await (const c of req) chunks.push(c)
    const { POST } = await import(API[path]), out = await POST(new Request(`http://${req.headers.host}${path}`, { method: 'POST', headers: { host: req.headers.host, ...(req.headers.origin ? { origin: req.headers.origin } : {}) }, body: Buffer.concat(chunks) }))
    res.statusCode = out.status; out.headers.forEach((v, k) => res.setHeader(k, v)); return res.end(await out.text())
  }
  const file = join('dist', normalize(path === '/' ? '/index.html' : path))
  if (!file.startsWith('dist') || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; return res.end('Not found') }
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream'); createReadStream(file).pipe(res)
}).listen(PORT, () => console.log(`http://localhost:${PORT}`))
