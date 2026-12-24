/** "Make my own line": what someone may ask for, and how the AI's answer is checked before anyone sees it. */
export interface Stop { name: string; call: string; opposite: string; claim: string; camera: 'yes' | 'partly' | 'no' }
export interface OwnLine { name: string; stops: Stop[] }

const MOST = 6
const WISH = /^[\p{L}\p{M}\p{N} ,.'’!?&:/।、。-]{3,160}$/u
const NAME = /^[A-Za-z][A-Za-z '-]{1,23}$/
const CALL = /^[A-Za-z][A-Za-z ']{3,33}$/
/** The same characters the photo check accepts. */
const CLAIM = /^[A-Za-z0-9 ,.:'-]{8,160}$/

export function parseWish(body: unknown): string | null {
  const wish = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).wish : null
  if (typeof wish !== 'string') return null
  const clean = wish.replace(/\s+/g, ' ').trim()
  return WISH.test(clean) ? clean : null
}

const words = (s: string) => s.toLowerCase().replace(/'/g, '').split(/\s+/).filter(Boolean)
/** "Gas tap shut" and "Gas tap open" share the thing and differ in its state. Both halves are needed to catch a slip of the tongue. */
export function splitCall(call: string, opposite: string): { thing: string[]; safe: string[]; unsafe: string[] } | null {
  const a = words(call), b = words(opposite), thing = a.filter((w) => b.includes(w)), safe = a.filter((w) => !b.includes(w)), unsafe = b.filter((w) => !a.includes(w))
  return thing.length && safe.length && unsafe.length ? { thing, safe, unsafe } : null
}

function parseStop(x: unknown): Stop | null {
  if (typeof x !== 'object' || x === null) return null
  const { name, call, opposite, claim, camera } = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/’/g, "'").replace(/\s+/g, ' ').trim().replace(/!$/, '') : ''])) as Record<string, string>
  if (!NAME.test(name ?? '') || !CALL.test(call ?? '') || !CALL.test(opposite ?? '') || !CLAIM.test(claim ?? '') || !splitCall(call!, opposite!)) return null
  return { name: name!, call: call!, opposite: opposite!, claim: claim!, camera: camera === 'yes' || camera === 'no' ? camera : 'partly' }
}

export function parseLine(text: string): OwnLine | null {
  try {
    const { name, stops } = JSON.parse(text) as Record<string, unknown>
    if (!Array.isArray(stops)) return null
    const good = stops.map(parseStop).filter((s) => s !== null)
    const once = good.filter((s, i) => good.findIndex((o) => o.name.toLowerCase() === s.name.toLowerCase()) === i).slice(0, MOST)
    return once.length ? { name: typeof name === 'string' && NAME.test(name.trim()) ? name.trim() : 'My line', stops: once } : null
  } catch { return null }
}

export const LINE_PROMPT = (wish: string) => `Someone wants a short safety routine in the style of Japanese railway "pointing and calling": at each stop they point at one thing and say its safe state out loud.
They typed: "${wish}"
Give the whole routine a name of 1 to 3 words for the place or moment, such as "Chemistry lab" or "Bedtime", never the name of one stop. Write 3 to 5 stops, in a sensible walking order, for the things that people really forget at that moment and that matter if forgotten. Each stop is one thing they can stand in front of and point at right then.
For each stop give:
- name: the thing, 1 or 2 plain words, such as "Gas tap"
- call: what they say, the thing and then its safe state, 2 to 4 words, such as "Gas tap shut"
- opposite: the same thing in its unsafe state, such as "Gas tap open". It must start with the same words as the call, and it must be a real problem if true.
- claim: one short, plain sentence that says it is in the safe state, such as "The gas tap is shut." Don't mention labels, marks or other details that may not be there.
- camera: "yes" if a photo of the thing usually shows its state, "partly" if it sometimes does, "no" if it can't, such as something zipped inside a bag
Use plain English words without digits, quotes or brackets. If what they typed is not about checking things, write a line for leaving home.`
