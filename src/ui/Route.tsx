import type { Station } from '../core/stations.ts'

/** The stops on a line, drawn like a route map. Each one is written as the words to say. */
export function Route({ stations }: { stations: readonly Station[] }) {
  return (
    <ol className="route">
      {stations.map((s) => <li key={s.id}><span className="stop-dot" /><strong>{s.call}!</strong></li>)}
    </ol>
  )
}
