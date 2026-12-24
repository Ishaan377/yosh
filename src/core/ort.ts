import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

/** Both on-device models share this one runtime. It is served with the site, so nothing is fetched from anywhere else. */
export function setUpRuntime(env: { wasm?: { wasmPaths?: unknown; numThreads?: number } }): void {
  env.wasm ??= {}
  env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.origin).href }
  env.wasm.numThreads = 1 // several threads need special page headers, and one is fast enough
}
