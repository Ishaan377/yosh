/** Tries once, and once more after each of the given waits (in milliseconds). If nothing works, the last failure is passed on. */
export async function retry<T>(attempt: () => Promise<T>, waits: readonly number[], pause = (ms: number): Promise<unknown> => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  for (const ms of waits) {
    try { return await attempt() } catch { await pause(ms) }
  }
  return attempt()
}
