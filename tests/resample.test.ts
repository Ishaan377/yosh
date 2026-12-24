import { describe, expect, test } from 'vitest'
import { createResampler } from '../src/core/resample.ts'

const tone = (hz: number, rate: number, seconds: number) => Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate))
const run = (from: number, to: number, x: Float32Array, block = 512) => { const r = createResampler(from, to), out: number[] = []; for (let i = 0; i < x.length; i += block) out.push(...r(x.slice(i, i + block))); return out }
const loudest = (x: number[]) => Math.max(...x.slice(100, -100).map(Math.abs))
const crossings = (x: number[]) => x.filter((v, i) => i > 0 && v >= 0 && x[i - 1]! < 0).length

describe('changing the microphone rate', () => {
  test('gives the right amount of sound, whatever the microphone', () => { for (const from of [48_000, 44_100, 22_050]) expect(Math.abs(run(from, 16_000, tone(300, from, 1)).length - 16_000)).toBeLessThan(5) })
  test('keeps the pitch and loudness of a voice', () => { for (const from of [48_000, 44_100]) { const x = run(from, 16_000, tone(440, from, 1)); expect(Math.abs(crossings(x) - 440)).toBeLessThanOrEqual(1); expect(loudest(x)).toBeGreaterThan(0.95) } })
  test('quietens hiss that is too high for the new rate', () => expect(loudest(run(48_000, 16_000, tone(15_500, 48_000, 0.5)))).toBeLessThan(0.1))
  test('gives the same sound however it is cut into blocks', () => { const x = tone(700, 44_100, 0.4), a = run(44_100, 16_000, x, 512), b = run(44_100, 16_000, x, 128); expect(Math.abs(a.length - b.length)).toBeLessThanOrEqual(1); for (let i = 0; i < Math.min(a.length, b.length); i += 37) expect(a[i]).toBeCloseTo(b[i]!, 5) })
  test('leaves sound alone when the rate already fits', () => { const x = tone(440, 16_000, 0.1); expect(run(16_000, 16_000, x)).toEqual([...x]) })
})
