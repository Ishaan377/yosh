import type { Call } from './call.ts'
import { STATIONS, type Station } from './stations.ts'

export type Kind = 'safe' | 'unsafe' | 'other'

/** How much worse than the model's own best guess a phrase may be, and how clearly "off" must beat "on". */
const SLACK = 10
const CLEAR = 1.5

/** The call, its dangerous opposite, and other stations' calls so that unrelated speech has somewhere else to land. */
export function phrasesFor(station: Station): { list: string[]; kinds: Kind[] } {
  const others = Object.values(STATIONS).filter((s) => s.id !== station.id).map((s) => s.says.safe[0]!)
  const list = [...station.says.safe, ...station.says.unsafe, ...others, 'Hello.', 'Turn it off.']
  const kinds = list.map((_, i): Kind => (i < station.says.safe.length ? 'safe' : i < station.says.safe.length + station.says.unsafe.length ? 'unsafe' : 'other'))
  return { list, kinds }
}

export function chooseCall(kinds: readonly Kind[], fit: readonly number[], best: number): Call {
  if (fit.length === 0 || fit.length !== kinds.length) return 'none'
  const top = (k: Kind) => Math.max(...fit.filter((_, i) => kinds[i] === k))
  const safe = top('safe'), unsafe = top('unsafe'), most = Math.max(...fit)
  if (most < best - SLACK) return 'none'
  if (most === unsafe) return 'contradiction'
  return most === safe && safe - unsafe >= CLEAR ? 'match' : 'none'
}

/**
 * How likely the model finds each phrase, as a log-probability (0 is certain, more negative is less likely).
 * `logits` holds one batch shaped [phrases, steps, words]; steps past the end of a phrase are padding.
 */
export function scorePhrases(logits: Float32Array, steps: number, words: number, phrases: readonly (readonly number[])[]): number[] {
  return phrases.map((ids, p) => ids.reduce((sum, id, i) => {
    const row = logits.subarray((p * steps + i) * words, (p * steps + i + 1) * words)
    let top = -Infinity
    for (const v of row) if (v > top) top = v
    let z = 0
    for (const v of row) z += Math.exp(v - top)
    return sum + row[id]! - top - Math.log(z)
  }, 0))
}
