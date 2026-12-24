/** The ride down the hallway: which rendered picture belongs to which scroll position. The pictures come from studio/home.py. */
export const PICTURES = 168
/** `done` is the picture where the flame goes out, the water stops, the lamp goes dark or the lock turns. */
export const STOPS = [{ id: 'stove', done: 35 }, { id: 'tap', done: 70 }, { id: 'lamp', done: 105 }, { id: 'door', done: 140 }] as const

/** Scroll distance (in screens) against picture. Travelling is quick; at a stop the pictures almost stand still. */
const KNOTS: readonly (readonly [screens: number, picture: number])[] = (() => {
  const k: [number, number][] = [[0, 0], [0.15, 0]]
  let at = 0.15
  for (const { done } of STOPS) { at += 0.55; k.push([at, done - 5]); at += 0.28; k.push([at, done]); at += 0.62; k.push([at, done + 5]) }
  at += 0.75; k.push([at, PICTURES - 1])
  return k
})()
export const SCREENS = KNOTS.at(-1)![0]

const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function pictureAt(progress: number): number {
  const at = clamp(progress) * SCREENS, i = Math.max(1, KNOTS.findIndex(([s]) => s >= at)), [s0, p0] = KNOTS[i - 1]!, [s1, p1] = KNOTS[i]!
  return p0 + (p1 - p0) * clamp((at - s0) / (s1 - s0))
}

/** Where to scroll so that a stop has just been answered. */
export const scrollTo = (stop: number): number => (KNOTS[2 + stop * 3 + 1]![0] + 0.12) / SCREENS

export function captionAt(picture: number): { stop: number; shown: number; done: boolean } | null {
  const stop = STOPS.findIndex(({ done }) => picture > done - 11 && picture < done + 9)
  if (stop < 0) return null
  const from = picture - STOPS[stop]!.done
  return { stop, shown: from < -6 ? clamp((from + 11) / 5) : from > 5 ? clamp((9 - from) / 4) : 1, done: from >= 0 }
}

/** First a few pictures spread over the whole ride, then the ones between them, so scrolling works early. */
export function loadOrder(n: number): number[] {
  const order = new Set<number>([0])
  for (let step = 16; step >= 1; step /= 2) { for (let i = 0; i < n; i += step) order.add(i); order.add(n - 1) }
  return [...order]
}

export function nearest(have: (i: number) => boolean, want: number, n: number): number {
  const w = Math.round(want)
  for (let d = 0; d < n; d++) { if (w - d >= 0 && have(w - d)) return w - d; if (w + d < n && have(w + d)) return w + d }
  return -1
}
