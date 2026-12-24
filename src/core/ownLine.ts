import { splitCall, type OwnLine } from '../../api/_line.ts'
import type { Line, Station } from './stations.ts'

/** Turns the AI's answer into stations that follow the same rules as the built-in ones. */
export function lineFrom(own: OwnLine): Line {
  const stations = own.stops.flatMap((s): Station[] => {
    const parts = splitCall(s.call, s.opposite)
    if (!parts) return []
    const { thing, safe, unsafe } = parts
    return [{ id: `own-${thing.join('-')}`, name: s.name, call: s.call, claim: s.claim, camera: s.camera, objects: thing, safe, unsafe, says: { safe: [`${s.call}.`], unsafe: [`${s.opposite}.`] } }]
  })
  return { id: 'own', name: own.name, stations }
}
