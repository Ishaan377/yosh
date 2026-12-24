import { describe, expect, it } from 'vitest'
import { onScreen } from '../src/core/frame.ts'

/** The camera picture fills the screen and is cropped to fit, so a spot in the picture is not the same fraction of the screen. */
describe('onScreen', () => {
  const phone = { width: 390, height: 844 }

  it('keeps the middle of the picture in the middle of the screen', () => {
    expect(onScreen({ x: 0.5, y: 0.5 }, { width: 1280, height: 960 }, phone, false)).toEqual({ x: 195, y: 422 })
  })

  it('accounts for the sides that a wide picture loses on a tall phone', () => {
    // 1280x960 scaled to 844 high is 1125.33 wide, so 367.67 is cut from each side.
    const p = onScreen({ x: 0.4, y: 0.25 }, { width: 1280, height: 960 }, phone, false)
    expect(p.x).toBeCloseTo(0.4 * 1125.333 - 367.667, 1)
    expect(p.y).toBeCloseTo(211, 1)
  })

  it('accounts for the top and bottom that a tall picture loses on a wide screen', () => {
    const p = onScreen({ x: 0.5, y: 0.6 }, { width: 600, height: 800 }, { width: 1200, height: 800 }, false)
    expect(p.x).toBeCloseTo(600, 1)
    expect(p.y).toBeCloseTo(0.6 * 1600 - 400, 1)
  })

  it('flips left and right for a mirrored front camera', () => {
    const plain = onScreen({ x: 0.45, y: 0.5 }, { width: 1280, height: 960 }, phone, false)
    const mirror = onScreen({ x: 0.45, y: 0.5 }, { width: 1280, height: 960 }, phone, true)
    expect(plain.x + mirror.x).toBeCloseTo(390, 5)
  })

  it('falls back to the screen itself before the camera size is known', () => {
    expect(onScreen({ x: 0.25, y: 0.5 }, { width: 0, height: 0 }, phone, false)).toEqual({ x: 97.5, y: 422 })
  })
})
