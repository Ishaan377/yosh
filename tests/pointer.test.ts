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
  test('keeps the shape of the camera, in steps of 32, 320 on the long side', () => {
    expect(fitFrame(1280, 720)).toEqual({ width: 320, height: 192 }); expect(fitFrame(720, 960)).toEqual({ width: 256, height: 320 }); expect(fitFrame(640, 480)).toEqual({ width: 320, height: 256 })
  })
})

describe('from single pictures to a steady finger', () => {
  const at = (score: number, x = 0.5) => ({ score, tip: { x, y: 0.5 }, knuckle: { x, y: 0.7 } })
  test('needs a clear point to start, then forgives a weaker picture', () => {
    const sense = createPointingSense()
    const weak = (START_AT + KEEP_AT) / 2
    expect(sense(at(weak))).toBeNull(); expect(sense(at(0.8))).not.toBeNull(); expect(sense(at(weak))).not.toBeNull(); expect(sense(at(KEEP_AT / 2))).toBeNull(); expect(sense(at(weak))).toBeNull()
  })
  test('glides instead of jittering', () => {
    const sense = createPointingSense(); sense(at(0.8, 0.5))
    const { x } = sense(at(0.8, 0.54))!
    expect(x).toBeGreaterThan(0.505); expect(x).toBeLessThan(0.54)
  })
  test('jumps straight to a new place when the hand really moved', () => { const sense = createPointingSense(); sense(at(0.8, 0.2)); expect(sense(at(0.8, 0.8))!.x).toBeCloseTo(0.8, 5) })
})
