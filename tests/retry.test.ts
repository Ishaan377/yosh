import { describe, expect, test } from 'vitest'
import { retry } from '../src/core/retry.ts'

/** Fails the first `bad` times. Notes how long it was asked to wait. */
const shaky = (bad: number) => { let calls = 0; const waited: number[] = []; return { waited, count: () => calls, go: async () => { calls++; if (calls <= bad) throw new Error(`failure ${calls}`); return 'loaded' }, pause: async (ms: number) => { waited.push(ms) } } }

describe('loading over a bad connection', () => {
  test('when it works, it is done once', async () => { const s = shaky(0); expect(await retry(s.go, [700, 2500], s.pause)).toBe('loaded'); expect(s.count()).toBe(1); expect(s.waited).toEqual([]) })
  test('after a failure it waits a little and tries again', async () => { const s = shaky(2); expect(await retry(s.go, [700, 2500], s.pause)).toBe('loaded'); expect(s.count()).toBe(3); expect(s.waited).toEqual([700, 2500]) })
  test('if it never works, the last failure is passed on', async () => { const s = shaky(9); await expect(retry(s.go, [700, 2500], s.pause)).rejects.toThrow('failure 3'); expect(s.count()).toBe(3) })
  test('something that throws at once counts as a failure too', async () => { let n = 0; expect(await retry(() => { if (!n++) throw new Error('no audio'); return Promise.resolve('fine') }, [5], async () => {})).toBe('fine') })
})
