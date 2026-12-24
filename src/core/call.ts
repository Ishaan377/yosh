import type { Station } from './stations.ts'

export type Call = 'match' | 'contradiction' | 'none'

/** Things speech recognition writes when someone clearly said the word on the right. */
const SLIPS: Record<string, string> = { of: 'off', offf: 'off', close: 'closed', clothes: 'closed', clothed: 'closed', lock: 'locked', locks: 'locked', looked: 'locked', un: 'not', isnt: 'not', arent: 'not', wasnt: 'not', dont: 'not' }

const words = (text: string) =>
  text.toLowerCase().replace(/\[.*?\]|\(.*?\)/g, ' ').replace(/['\u2019]/g, '').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

const same = (heard: string, wanted: string) => heard === wanted || heard === wanted + 's' || (wanted.length >= 5 && distance(heard, wanted) <= 1)

/** Did they name this thing and say it is safe? Saying the opposite must never pass. */
export function judgeCall(transcript: string, station: Station): Call {
  const heard = words(transcript)
  const at = heard.findIndex((w) => station.objects.some((o) => same(w, o)))
  if (at < 0) return 'none'
  const states = heard.filter((_, i) => i !== at)
  const said = (list: string[]) => states.some((w) => list.includes(w) || (list.includes(SLIPS[w] ?? '')))
  if (said(station.unsafe)) return 'contradiction'
  if (!said(station.safe)) return 'none'
  return states.some((w) => w === 'not' || SLIPS[w] === 'not') ? 'contradiction' : 'match'
}
