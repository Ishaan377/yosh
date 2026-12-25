/**
 * The ride down the hallway: which rendered picture belongs to which scroll position.
 * The score comes from studio/ridepath.py, which also steers the camera in Blender. It makes sure that the picture moves about as far as the page does.
 */
import score from './ride-score.json' with { type: 'json' }

export const PICTURES = score.at.length
/** How much scrolling the whole ride takes, in pixels. One nudge of a mouse wheel is 100. */
export const LENGTH = score.length
/** Where the front door begins to open. */
export const EXIT = score.exit
/** How far things have moved across the picture by then, for a picture 1440 pixels wide. */
export const MOVED: readonly number[] = score.moved
/** `from` and `to` are where the camera arrives and leaves. At `done` the flame goes out, the water stops, the lamp goes dark or the lock turns. */
export const STOPS: readonly { id: string; from: number; done: number; to: number }[] = score.stops

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** The picture for a scroll position. In between two pictures it is a fraction. */
export function pictureAt(x: number): number {
  const at = score.at
  if (x <= at[0]!) return 0
  if (x >= at[PICTURES - 1]!) return PICTURES - 1
  let low = 0, high = PICTURES - 1
  while (high - low > 1) { const mid = (low + high) >> 1; if (at[mid]! <= x) low = mid; else high = mid }
  return low + (x - at[low]!) / (at[high]! - at[low]!)
}

/** The nearest position with a picture of its own. Two mixed pictures are fine while moving, but not to look at. */
export const settled = (x: number): number => score.at[Math.round(pictureAt(x))]!

/** Where to scroll so that a stop has just been answered. */
export const scrollTo = (stop: number): number => STOPS[stop]!.done + 110

export function captionAt(x: number): { stop: number; shown: number; done: boolean } | null {
  const stop = STOPS.findIndex((s) => x > s.from - 140 && x < s.to + 60)
  if (stop < 0) return null
  const s = STOPS[stop]!
  return { stop, shown: Math.min(clamp((x - s.from + 140) / 170), clamp((s.to + 60 - x) / 170)), done: x >= s.done + 10 }
}

/** The names of the stops are white, so they go before the open door lets the daylight in. */
export const mapAt = (x: number): number => clamp((EXIT + 450 - x) / 200)

/** The train has some weight: it follows the page a little behind, and just as softly on every screen, whatever its speed. */
export function follow(shown: number, want: number, ms: number, softness = 150): number {
  return shown + (want - shown) * (1 - Math.exp(-Math.min(ms, 100) / softness))
}

/** First a few pictures spread over the whole ride, then the ones between them, so scrolling works early. */
export function loadOrder(n: number): number[] {
  const order = new Set<number>([0])
  for (let step = 16; step >= 1; step /= 2) { for (let i = 0; i < n; i += step) order.add(i); order.add(n - 1) }
  return [...order]
}

/** Which of the pictures still to be loaded is closest to where we are. */
export function closest(queue: readonly number[], here: number): number {
  let best = -1
  queue.forEach((q, i) => { if (best < 0 || Math.abs(q - here) < Math.abs(queue[best]! - here)) best = i })
  return best
}

/** The two pictures on either side that have arrived, and how to mix them. Pictures that are far apart are never mixed: that looks like seeing double. */
export function between(have: (i: number) => boolean, at: number, n: number): { low: number; high: number; mix: number } | null {
  let low = Math.floor(at), high = Math.ceil(at)
  while (low >= 0 && !have(low)) low--
  while (high < n && !have(high)) high++
  if (low < 0 && high >= n) return null
  if (low < 0) low = high
  if (high >= n) high = low
  if (high - low > 2) { if (at - low <= high - at) high = low; else low = high }
  return { low, high, mix: high === low ? 0 : (at - low) / (high - low) }
}
