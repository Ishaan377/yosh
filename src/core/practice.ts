import type { Station } from './stations.ts'

const FILLER = new Set('a an the this that these those is are it its my your our i im am see here there and so ok okay um uh hmm you yosh yoshi josh yes no oh well just off on out in closed shut locked open unlocked'.split(' '))

/** Practice mode has no fixed list: whatever you name becomes the thing to confirm. */
export function practiceStation(transcript: string): Station | null {
  const name = transcript.toLowerCase().replace(/\[.*?\]|\(.*?\)/g, ' ').replace(/['\u2019]/g, '').replace(/[^a-z\s]/g, ' ')
    .split(/\s+/).filter((w) => w.length > 1 && !FILLER.has(w)).slice(0, 3).join(' ')
  if (name.length < 3) return null
  return thing(name)
}

export const thing = (name: string): Station => ({ id: 'practice', name, call: name, claim: name, objects: [name], safe: [], unsafe: [], says: { safe: [], unsafe: [] } })
