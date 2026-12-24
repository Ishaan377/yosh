import { describe, expect, test } from 'vitest'
import { createSplitter } from '../src/core/voice.ts'

const RATE = 16_000, FRAME = 512
/** Feeds seconds of loudness (0 to 1) and returns the lengths, in seconds, of the phrases that came out. */
function phrases(parts: [seconds: number, level: number][]): number[] {
  const out: number[] = [], s = createSplitter(RATE, (a) => out.push(a.length / RATE))
  for (const [sec, level] of parts)
    for (let i = 0; i < (sec * RATE) / FRAME; i++) s.push(Float32Array.from({ length: FRAME }, (_, n) => Math.sin(n * 0.3) * level))
  return out
}

describe('splitting the microphone into phrases', () => {
  test('one phrase between two silences', () => {
    const p = phrases([[1, 0.002], [0.8, 0.3], [1, 0.002]])
    expect(p).toHaveLength(1)
    expect(p[0]).toBeGreaterThan(0.8); expect(p[0]).toBeLessThan(1.8)
  })
  test('silence and steady background noise give nothing', () => {
    expect(phrases([[3, 0]])).toHaveLength(0)
    expect(phrases([[6, 0.03]])).toHaveLength(0)
  })
  test('a short click is not a phrase', () => expect(phrases([[1, 0.002], [0.06, 0.6], [1, 0.002]])).toHaveLength(0))
  test('someone who keeps talking is still heard', () => expect(phrases([[1, 0.002], [7, 0.3], [1, 0.002]]).length).toBeGreaterThanOrEqual(2))
  test('a call is heard over a noisy fan', () => expect(phrases([[2, 0.03], [0.8, 0.35], [1, 0.03]])).toHaveLength(1))
})
