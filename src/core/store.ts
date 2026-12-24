/** Everything Yosh remembers stays in this browser. */
import type { Line } from './stations.ts'
import { dropOld, type Run } from './ticket.ts'

const RUNS = 'yosh-runs', LOOKS = 'yosh-looks', OWN = 'yosh-own-line'

function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback } catch { return fallback }
}
/** False if the storage is full or blocked. */
function write(key: string, value: unknown): boolean { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } }

export function loadRuns(now = Date.now()): Run[] {
  const kept = dropOld(read<Run[]>(RUNS, []), now)
  write(RUNS, kept)
  return kept
}
/** The newest run matters most. If the photos fill the storage, older runs go first, and at the very end its own photos. */
export function saveRun(run: Run) {
  const runs = [run, ...loadRuns().filter((r) => r.id !== run.id)]
  for (const n of [20, 8, 4, 2, 1]) if (write(RUNS, runs.slice(0, n))) return
  write(RUNS, [{ ...run, stamps: run.stamps.map(({ photo: _, ...s }) => s) }])
}
export function clearRuns() { write(RUNS, []); write(LOOKS, []) }
export function noteLook(now = Date.now()): number[] {
  const looks = [...read<number[]>(LOOKS, []).filter((t) => now - t < 3_600_000), now]
  write(LOOKS, looks)
  return looks
}
export const loadOwnLine = () => { const l = read<Line | null>(OWN, null); return l?.stations?.length ? l : null }
export function saveOwnLine(line: Line | null) { write(OWN, line) }
