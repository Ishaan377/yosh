import { describe, expect, test } from 'vitest'
import { captionAt, loadOrder, nearest, pictureAt, PICTURES, scrollTo, STOPS } from '../src/core/ride.ts'

const steps = Array.from({ length: 1001 }, (_, i) => i / 1000)

describe('riding down the hallway', () => {
  test('starts at the first picture and ends at the last', () => { expect(pictureAt(0)).toBe(0); expect(pictureAt(1)).toBe(PICTURES - 1); expect(pictureAt(-1)).toBe(0); expect(pictureAt(2)).toBe(PICTURES - 1) })
  test('only ever moves forward as you scroll down', () => { for (let i = 1; i < steps.length; i++) expect(pictureAt(steps[i]!)).toBeGreaterThanOrEqual(pictureAt(steps[i - 1]!)) })
  test('stays at each stop long enough to read, longer than it takes to get there', () => {
    for (const s of STOPS) { const here = steps.filter((p) => Math.abs(pictureAt(p) - s.done) <= 6).length; expect(here).toBeGreaterThan(100) }
  })
  test('a link to a stop lands where its call has just been answered', () => { for (const [i, s] of STOPS.entries()) { const c = captionAt(pictureAt(scrollTo(i))); expect(c).toMatchObject({ stop: i, done: true }); expect(c!.shown).toBe(1); expect(pictureAt(scrollTo(i))).toBeGreaterThanOrEqual(s.done) } })
  test('one caption at a time, and none on the opening view', () => { expect(captionAt(0)).toBeNull(); expect(captionAt(PICTURES - 1)).toBeNull(); const seen = new Set(steps.map((p) => captionAt(pictureAt(p))?.stop)); expect(seen).toEqual(new Set([undefined, 0, 1, 2, 3])) })
})

describe('loading the pictures', () => {
  test('every picture once, a rough ride first and the gaps after', () => { const o = loadOrder(PICTURES); expect(new Set(o).size).toBe(PICTURES); expect(o[0]).toBe(0); expect(Math.max(...o.slice(0, 12))).toBeGreaterThan(PICTURES * 0.9) })
  test('until one has arrived, the nearest one stands in', () => { const have = [true, false, false, false, true]; expect(nearest((i) => have[i]!, 1, 5)).toBe(0); expect(nearest((i) => have[i]!, 3, 5)).toBe(4); expect(nearest(() => false, 2, 5)).toBe(-1) })
})
