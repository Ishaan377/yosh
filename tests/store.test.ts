import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Run } from '../src/core/ticket.ts'

/** A browser's storage with a size limit, like the real one (about 5 million characters). */
function storage(limit: number) {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k), setItem: (k: string, v: string) => { const others = [...m].reduce((n, [key, val]) => n + (key === k ? 0 : key.length + val.length), 0); if (others + k.length + v.length > limit) throw new Error('QuotaExceededError'); m.set(k, v) } }
}
const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } }
const run = (id: string, minutesAgo: number, photo = 100): Run => ({ id, line: 'Leaving home', startedAt: Date.now() - minutesAgo * 60_000, stamps: [{ station: 'stove', name: 'Stove', call: 'Stove off', at: Date.now() - minutesAgo * 60_000, agreed: true, seen: 'a clean hob', photo: 'x'.repeat(photo) }] })
const fresh = async () => { vi.resetModules(); return { store: await import('../src/core/store.ts'), sound: await import('../src/core/sound.ts') } }

describe('what Yosh remembers', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', storage(5_000_000)) })
  test('the newest run comes first, and yesterday is forgotten', async () => {
    const { store } = await fresh(); store.saveRun(run('old', 60 * 25)); store.saveRun(run('a', 30)); store.saveRun(run('b', 5))
    expect(store.loadRuns().map((r) => r.id)).toEqual(['b', 'a'])
  })
  test('when the photos fill the storage, old runs make room for the newest one', async () => {
    vi.stubGlobal('localStorage', storage(10_000)); const { store } = await fresh()
    for (let i = 0; i < 8; i++) store.saveRun(run(`r${i}`, 60 - i, 3000))
    const kept = store.loadRuns(); expect(kept[0]!.id).toBe('r7'); expect(kept[0]!.stamps[0]!.photo).toHaveLength(3000)
  })
  test('if even one photo is too big, the check is still remembered, without its photo', async () => {
    vi.stubGlobal('localStorage', storage(2000)); const { store } = await fresh(); store.saveRun(run('big', 1, 9000))
    expect(store.loadRuns()[0]).toMatchObject({ id: 'big', stamps: [{ call: 'Stove off', agreed: true }] })
  })
  test('deleting really deletes', async () => { const { store } = await fresh(); store.saveRun(run('a', 1)); store.clearRuns(); expect(store.loadRuns()).toEqual([]) })
})

describe('when the browser blocks storage', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', blocked) })
  test('nothing breaks', async () => {
    const { store, sound } = await fresh()
    expect(() => { store.saveRun(run('a', 1)); store.clearRuns(); store.saveOwnLine(null); store.noteLook(); sound.setMuted(true) }).not.toThrow()
    expect(store.loadRuns()).toEqual([]); expect(sound.isMuted()).toBe(true)
  })
})
