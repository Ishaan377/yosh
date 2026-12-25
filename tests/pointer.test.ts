import { describe, expect, test } from 'vitest'
import { createPointingSense, fitFrame, KEEP_AT, pointTarget, readMaps, START_AT } from '../src/core/pointer.ts'

const W = 8, H = 6
/** Two dark heat maps (fingertip, knuckle) with a few bright cells. Values are logits: 0 means 50%, -12 means almost certainly not. */
const maps = (...bright: [map: 0 | 1, x: number, y: number, value: number][]) => { const m = new Float32Array(2 * W * H).fill(-12); for (const [k, x, y, v] of bright) m[k * W * H + y * W + x] = v; return m }

describe('reading the pointing model', () => {
  test('finds the fingertip and the knuckle', () => {
    const r = readMaps(maps([0, 3, 1, 4], [1, 5, 4, 4]), W, H)
    expect(r.score).toBeCloseTo(0.982, 3)
    expect(r.tip.x).toBeCloseTo(3.5 / W, 3); expect(r.tip.y).toBeCloseTo(1.5 / H, 3)
    expect(r.knuckle.x).toBeCloseTo(5.5 / W, 3); expect(r.knuckle.y).toBeCloseTo(4.5 / H, 3)
  })
  test('settles between two cells when both are bright', () => {
    const { tip } = readMaps(maps([0, 3, 1, 3], [0, 4, 1, 2.9]), W, H)
    expect(tip.x).toBeGreaterThan(3.8 / W); expect(tip.x).toBeLessThan(4.2 / W)
  })
  test('nobody pointing means a score near zero', () => expect(readMaps(maps(), W, H).score).toBeLessThan(0.001))
  test('a fingertip at the very edge still counts', () => { const { tip } = readMaps(maps([0, 0, 0, 5], [0, 7, 5, 1]), W, H); expect(tip.x).toBeCloseTo(0.5 / W, 2); expect(tip.y).toBeCloseTo(0.5 / H, 2) })
})

describe('what the finger means', () => {
  test('a spot a little beyond the fingertip, along the finger', () => { const t = pointTarget({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.7 }); expect(t.x).toBeCloseTo(0.5); expect(t.y).toBeCloseTo(0.43) })
  test('never outside the picture', () => expect(pointTarget({ x: 0.98, y: 0.02 }, { x: 0.7, y: 0.4 })).toEqual({ x: 1, y: 0 }))
})

describe('the small picture the model looks at', () => {
  test('keeps the shape of the camera, in steps of 32, 384 on the long side', () => {
    expect(fitFrame(1280, 720)).toEqual({ width: 384, height: 224 }); expect(fitFrame(720, 960)).toEqual({ width: 288, height: 384 }); expect(fitFrame(640, 480)).toEqual({ width: 384, height: 288 })
  })
})

describe('more than one candidate', () => {
  test('a second bright spot, such as a shadow, is reported too', () => {
    const { tips } = readMaps(maps([0, 1, 1, 4], [0, 6, 4, 3]), W, H)
    expect(tips).toHaveLength(2); expect(tips[0]!.score).toBeGreaterThan(tips[1]!.score); expect(tips[1]!.x).toBeCloseTo(6.5 / W, 2)
  })
  test('neighbouring cells of one spot are not two fingers', () => expect(readMaps(maps([0, 3, 2, 4], [0, 4, 2, 3.9]), W, H).tips).toHaveLength(1))
})

describe('from single pictures to a steady finger', () => {
  const FRAME = 70 // milliseconds between two pictures on a phone
  const spot = (score: number, x = 0.5, y = 0.5) => ({ score, x, y })
  const at = (score: number, x = 0.5, y = 0.5, ...more: ReturnType<typeof spot>[]) => { const tips = [spot(score, x, y), ...more].sort((a, b) => b.score - a.score); return { score: tips[0]!.score, tip: tips[0]!, tips, knuckle: { x: tips[0]!.x, y: tips[0]!.y + 0.2 } } }
  /** Feeds pictures in and collects what comes out. */
  const feed = (pictures: ReturnType<typeof at>[], sense = createPointingSense()) => pictures.map((p, i) => sense(p, 1000 + i * FRAME))
  const noise = (() => { let s = 7; return (size: number) => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 2 * size } })()

  test('one lucky picture is not a finger, two in a row are', () => { const [a, b] = feed([at(0.8), at(0.8)]); expect(a).toBeNull(); expect(b).not.toBeNull() })
  test('two spots far apart are not the same finger', () => expect(feed([at(0.8, 0.2), at(0.8, 0.8)])[1]).toBeNull())
  test('needs a clear point to start, then forgives a weaker picture', () => {
    const weak = (START_AT + KEEP_AT) / 2
    expect(feed([at(weak), at(weak), at(weak)])).toEqual([null, null, null]); expect(feed([at(0.8), at(0.8), at(weak)])[2]).not.toBeNull()
  })
  test('one or two bad pictures do not lose the finger, but it goes when the hand is gone', () => {
    const r = feed([at(0.8), at(0.8), at(0), at(0), at(0.8), ...Array(8).fill(at(0))]); expect(r[2]).not.toBeNull(); expect(r[3]).not.toBeNull(); expect(r[4]).not.toBeNull(); expect(r.at(-1)).toBeNull()
  })
  test('a hand held still gives a ring that hardly trembles, even with a poor camera', () => {
    const r = feed(Array.from({ length: 60 }, () => at(0.6, 0.5 + noise(0.02), 0.5 + noise(0.02)))).slice(15).map((p) => p!.x), steps = r.slice(1).map((x, i) => Math.abs(x - r[i]!))
    expect(Math.max(...r) - Math.min(...r)).toBeLessThan(0.02); expect(steps.reduce((a, b) => a + b) / steps.length).toBeLessThan(0.003)
  })
  test('a shadow that is brighter for a moment does not steal the ring', () => {
    const r = feed([at(0.7, 0.3), at(0.7, 0.3), at(0.7, 0.3), at(0.4, 0.3, 0.5, spot(0.75, 0.7)), at(0.4, 0.3, 0.5, spot(0.75, 0.7)), at(0.7, 0.3)]); for (const p of r.slice(1)) expect(Math.abs(p!.x - 0.3)).toBeLessThan(0.03)
  })
  test('a single picture with the finger somewhere else is ignored', () => { const r = feed([at(0.7, 0.3), at(0.7, 0.3), at(0.7, 0.8), at(0.7, 0.3)]); expect(r[2]!.x).toBeCloseTo(0.3, 1); expect(r[3]!.x).toBeCloseTo(0.3, 1) })
  test('when the hand really went somewhere else, the ring is there within a third of a second', () => { const r = feed([at(0.8, 0.2), at(0.8, 0.2), ...Array.from({ length: 5 }, () => at(0.8, 0.8))]); expect(r.at(-1)!.x).toBeCloseTo(0.8, 1) })
  test('if the ring sits on a shadow, a clearly better finger wins it back', () => { const r = feed([at(0.6, 0.7), at(0.6, 0.7), ...Array.from({ length: 8 }, () => at(0.35, 0.7, 0.5, spot(0.85, 0.3)))]); expect(r[3]!.x).toBeCloseTo(0.7, 1); expect(r.at(-1)!.x).toBeCloseTo(0.3, 1) })
  test('a moving hand is followed closely', () => { const r = feed(Array.from({ length: 20 }, (_, i) => at(0.8, 0.2 + i * 0.03))); expect(Math.abs(r.at(-1)!.x - (0.2 + 19 * 0.03))).toBeLessThan(0.05) })
})
