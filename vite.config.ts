import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Runs the same server functions locally that Vercel runs in production. */
const localApi = (): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    for (const name of ['look', 'line']) server.middlewares.use(`/api/${name}`, async (req, res) => {
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      const { POST } = (await server.ssrLoadModule(`/api/${name}.ts`)) as { POST: (r: Request) => Promise<Response> }
      const out = await POST(new Request(`http://localhost/api/${name}`, { method: 'POST', body: Buffer.concat(chunks) }))
      res.statusCode = out.status
      out.headers.forEach((v, k) => res.setHeader(k, v))
      res.end(await out.text())
    })
  },
})

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'ADAPTION_'))
  return {
    plugins: [react(), localApi()],
    server: { port: 4310, strictPort: true, watch: { ignored: ['**/film/assets/**', '**/tests/fixtures/**', '**/dist/**'] } },
    build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
    // Both on-device models use the plain CPU runtime. It is half the download of the graphics-card one, and behaves the same on every device.
    resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' } },
    worker: { format: 'es' as const },
    optimizeDeps: { exclude: ['@huggingface/transformers', 'onnxruntime-web'] },
    test: { include: ['tests/**/*.test.ts'] },
  }
})
