/** Today's record of what was checked. It lives only on this device and deletes itself. */
export interface Stamp { station: string; name: string; call: string; at: number; agreed: boolean; seen: string; photo?: string }
export interface Run { id: string; line: string; startedAt: number; stamps: Stamp[] }

const HOUR = 3_600_000
/** A check answers "did I?" for this long. Anything older belongs to another day. */
const ANSWERS_FOR = 16 * HOUR
const KEEP_FOR = 24 * HOUR

export function didI(runs: readonly Run[], station: string, now: number): Stamp | null {
  const found = runs.flatMap((r) => r.stamps).filter((s) => s.station === station && now - s.at <= ANSWERS_FOR)
  return found.sort((a, b) => b.at - a.at)[0] ?? null
}

export const dropOld = (runs: readonly Run[], now: number) => runs.filter((r) => now - r.startedAt <= KEEP_FOR)

/** Checking the record over and over can feed the worry, so after a few looks in an hour we say so. */
export const shouldReassure = (looks: readonly number[], now: number) => looks.filter((t) => now - t <= HOUR).length >= 4
