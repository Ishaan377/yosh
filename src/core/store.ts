/** Everything Yosh remembers stays in this browser. */
import type { Line } from './stations.ts'
import { dropOld, type Run } from './ticket.ts'

const RUNS = 'yosh-runs', LOOKS = 'yosh-looks', OWN = 'yosh-own-line'

function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback } catch { return fallback }
}
function write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage is full or blocked: the check still counted */ } }

export function loadRuns(now = Date.now()): Run[] {
  const kept = dropOld(read<Run[]>(RUNS, []), now)
  write(RUNS, kept)
  return kept
}
export function saveRun(run: Run) { write(RUNS, [run, ...loadRuns().filter((r) => r.id !== run.id)].slice(0, 20)) }
export function clearRuns() { localStorage.removeItem(RUNS); localStorage.removeItem(LOOKS) }
export function noteLook(now = Date.now()): number[] {
  const looks = [...read<number[]>(LOOKS, []).filter((t) => now - t < 3_600_000), now]
  write(LOOKS, looks)
  return looks
}
export const loadOwnLine = () => { const l = read<Line | null>(OWN, null); return l?.stations?.length ? l : null }
export function saveOwnLine(line: Line | null) { if (line) write(OWN, line); else localStorage.removeItem(OWN) }
