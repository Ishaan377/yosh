import { readdirSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { between, captionAt, closest, EXIT, follow, LENGTH, loadOrder, mapAt, MOVED, pictureAt, PICTURES, scrollTo, settled, STOPS } from '../src/core/ride.ts'

const NUDGE = 100 // one click of a mouse wheel, in pixels
const every = (step: number) => Array.from({ length: Math.floor(LENGTH / step) + 1 }, (_, i) => i * step)
/** How far things move across a picture 1440 pixels wide, up to a scroll position. */
const moved = (x: number) => { const p = pictureAt(x), i = Math.floor(p); return MOVED[i]! + (MOVED[Math.min(PICTURES - 1, i + 1)]! - MOVED[i]!) * (p - i) }

describe('riding down the hallway', () => {
  test('starts at the first picture, ends at the last, and only moves forward', () => {
    expect(pictureAt(-50)).toBe(0); expect(pictureAt(0)).toBe(0); expect(pictureAt(LENGTH)).toBe(PICTURES - 1); expect(pictureAt(LENGTH + 500)).toBe(PICTURES - 1)
    const p = every(10).map(pictureAt); for (let i = 1; i < p.length; i++) expect(p[i]!).toBeGreaterThanOrEqual(p[i - 1]!)
  })
  test('no nudge of the wheel throws the picture further than the nudge itself', () => { for (const x of every(20)) expect(moved(x + NUDGE) - moved(x)).toBeLessThanOrEqual(NUDGE) })
  test('every trip between two stops lasts at least seven nudges', () => { const starts = [0, ...STOPS.map((s) => s.to)], ends = [...STOPS.map((s) => s.from), LENGTH]; starts.forEach((s, i) => expect(ends[i]! - s).toBeGreaterThanOrEqual(7 * NUDGE)) })
  test('all trips go at the same pace', () => { const mids = STOPS.map((s, i) => (s.from + (i ? STOPS[i - 1]!.to : 0)) / 2), pace = mids.map((x) => moved(x + NUDGE / 2) - moved(x - NUDGE / 2)); expect(Math.max(...pace) - Math.min(...pace)).toBeLessThan(10) })
  test('neighbouring pictures are so close that it looks like motion, not like slides', () => { for (let i = 1; i < PICTURES; i++) expect(MOVED[i]! - MOVED[i - 1]!).toBeLessThan(16) })
  test('a link to a stop lands where its call has just been answered', () => { for (const [i] of STOPS.entries()) expect(captionAt(scrollTo(i))).toMatchObject({ stop: i, done: true, shown: 1 }) })
  test('one caption at a time, four in all, and none on the opening view or on the way out', () => { expect(captionAt(0)).toBeNull(); expect(captionAt(EXIT + 400)).toBeNull(); expect(new Set(every(20).map((x) => captionAt(x)?.stop))).toEqual(new Set([undefined, 0, 1, 2, 3])) })
  test('the names of the stops are there all the way, and gone before daylight floods the picture', () => { for (const x of [0, 3000, EXIT, EXIT + 200]) expect(mapAt(x)).toBe(1); expect(mapAt(EXIT + 350)).toBeCloseTo(0.5, 1); expect(mapAt(EXIT + 460)).toBe(0); expect(mapAt(LENGTH)).toBe(0) })
  test('a caption can be read for at least four nudges', () => { for (const [i] of STOPS.entries()) expect(every(10).filter((x) => { const c = captionAt(x); return c?.stop === i && c.shown === 1 }).length * 10).toBeGreaterThanOrEqual(4 * NUDGE) })
})

test('every picture of the ride is there, for laptops and for phones, and no old ones are left', () => {
  const want = Array.from({ length: PICTURES }, (_, i) => `${String(i).padStart(3, '0')}.webp`)
  for (const kind of ['wide', 'tall']) expect(readdirSync(`public/ride/${kind}`).sort()).toEqual(want)
  expect(readdirSync('public/ride').sort()).toEqual(['arrive-tall.webp', 'arrive-wide.webp', 'clear-tall.webp', 'clear-wide.webp', 'first-tall.webp', 'first-wide.webp', 'tall', 'wide'])
})

describe('the weight of the train', () => {
  const run = (fps: number, seconds: number, want: number) => { let x = 0; const path = [x]; for (let i = 0; i < fps * seconds; i++) { x = follow(x, want, 1000 / fps); path.push(x) } return path }
  test('one nudge is spread over a good part of a second', () => { const p = run(60, 1, NUDGE); expect(p[6]!).toBeLessThan(70); expect(p[30]!).toBeGreaterThan(90); expect(p.at(-1)!).toBeGreaterThan(99) })
  test('it feels the same on a slow and on a fast screen', () => { const slow = run(60, 0.25, NUDGE).at(-1)!, fast = run(144, 0.25, NUDGE).at(-1)!; expect(Math.abs(slow - fast)).toBeLessThan(1) })
  test('it never runs past where the page is', () => expect(Math.max(...run(60, 2, NUDGE))).toBeLessThanOrEqual(NUDGE))
  test('a pause, for example in another tab, is no reason to jump', () => expect(follow(0, 1000, 5000)).toBeLessThan(600))
  test('when the page stands still, it comes to rest on a whole picture', () => { for (const x of every(37)) expect(pictureAt(settled(x)) % 1).toBeCloseTo(0, 5) })
})

describe('loading the pictures', () => {
  test('every picture once, a rough ride first and the gaps after', () => { const o = loadOrder(PICTURES); expect(new Set(o).size).toBe(PICTURES); expect(o[0]).toBe(0); expect(o.slice(0, 32)).toContain(PICTURES - 1) })
  test('between two pictures, both are mixed', () => { expect(between(() => true, 7.25, 20)).toEqual({ low: 7, high: 8, mix: 0.25 }); expect(between(() => true, 7, 20)).toEqual({ low: 7, high: 7, mix: 0 }) })
  test('one missing picture is bridged by its neighbours', () => { expect(between((i) => i !== 8, 8, 20)).toEqual({ low: 7, high: 9, mix: 0.5 }) })
  test('until more have arrived, only the nearest is shown, because mixing pictures that are far apart looks like seeing double', () => { const have = (i: number) => i % 10 === 0; expect(between(have, 12, 40)).toEqual({ low: 10, high: 10, mix: 0 }); expect(between(have, 16, 40)).toEqual({ low: 20, high: 20, mix: 0 }); expect(between(have, 35, 38)).toEqual({ low: 30, high: 30, mix: 0 }); expect(between(() => false, 3, 9)).toBeNull() })
  test('after the rough ride, the pictures around you come first', () => { const queue = [400, 12, 90, 101, 230]; expect(closest(queue, 98.4)).toBe(3); expect(closest(queue, 0)).toBe(1); expect(closest([], 5)).toBe(-1) })
})
