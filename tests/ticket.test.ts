import { describe, expect, test } from 'vitest'
import { didI, dropOld, shouldReassure, type Run } from '../src/core/ticket.ts'

const HOUR = 3_600_000, now = Date.UTC(2026, 11, 24, 12)
const run = (hoursAgo: number, agreed = true): Run => ({
  id: String(hoursAgo), line: 'Leaving home', startedAt: now - hoursAgo * HOUR,
  stamps: [{ station: 'stove', name: 'Stove', call: 'Stove off', at: now - hoursAgo * HOUR, agreed, seen: 'burners empty', photo: 'data:x' }],
})

describe('did I?', () => {
  test('answers with the latest check', () => {
    const a = didI([run(9), run(3)], 'stove', now)
    expect(a?.at).toBe(now - 3 * HOUR)
  })
  test('has no answer without a record', () => { expect(didI([], 'stove', now)).toBeNull(); expect(didI([run(3)], 'door', now)).toBeNull() })
  test('does not use yesterday to answer today', () => expect(didI([run(20)], 'stove', now)).toBeNull())
  test('keeps saying when the camera was not sure', () => expect(didI([run(3, false)], 'stove', now)?.agreed).toBe(false))
})

test('old checks are deleted, photos and all', () => {
  expect(dropOld([run(30), run(2)], now).map((r) => r.id)).toEqual(['2'])
})

test('gently says so when someone keeps coming back for reassurance', () => {
  const m = 60_000
  expect(shouldReassure([now - 5 * m, now - 3 * m], now)).toBe(false)
  expect(shouldReassure([now - 9 * m, now - 5 * m, now - 3 * m, now], now)).toBe(true)
  expect(shouldReassure([now - 5 * HOUR, now - 4 * HOUR, now - 3 * HOUR, now], now)).toBe(false)
})
