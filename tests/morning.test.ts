import { describe, expect, test } from 'vitest'
import { makeMornings, scoreMornings, ITEMS } from '../src/core/morning.ts'

describe('the morning test', () => {
  test('has exactly one unsafe morning, and it comes late', () => {
    for (let seed = 0; seed < 200; seed++) {
      const m = makeMornings(seed)
      const bad = m.flatMap((d, i) => ITEMS.filter((k) => d[k] === 'unsafe').map(() => i))
      expect(m).toHaveLength(14)
      expect(bad).toHaveLength(1)
      expect(bad[0]).toBeGreaterThanOrEqual(8)
      expect(bad[0]).toBeLessThanOrEqual(12)
    }
  })
  test('is the same for the same seed', () => expect(makeMornings(7)).toEqual(makeMornings(7)))
  test('says when the unsafe morning was waved through', () => {
    const m = makeMornings(3)
    const r = scoreMornings(m, m.map(() => ({ answer: 'go' as const, ms: 500 })))
    expect(r.caught).toBe(false)
    expect(r.day).toBe(m.findIndex((d) => ITEMS.some((k) => d[k] === 'unsafe')) + 1)
    expect(ITEMS).toContain(r.item)
  })
  test('says when it was caught, and counts false alarms', () => {
    const m = makeMornings(3), bad = m.findIndex((d) => ITEMS.some((k) => d[k] === 'unsafe'))
    const r = scoreMornings(m, m.map((_, i) => ({ answer: i === bad || i === 0 ? ('stop' as const) : ('go' as const), ms: 500 })))
    expect(r.caught).toBe(true); expect(r.falseAlarms).toBe(1)
  })
})
