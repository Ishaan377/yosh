import { describe, expect, test } from 'vitest'
import { start, step, type CheckEvent, type CheckState } from '../src/core/check.ts'

const at = { x: 0.5, y: 0.4 }
const run = (events: CheckEvent[], from: CheckState = start()) => events.reduce(step, from)
const point = (t: number, on = true): CheckEvent => ({ type: 'point', on, t, target: at })
const heard = (t: number, call: 'match' | 'contradiction' | 'none' = 'match'): CheckEvent => ({ type: 'heard', call, t })
const pointedAndCalled = [point(0), point(400), heard(900)]

describe('a check', () => {
  test('needs both a held point and a call before the camera looks', () => {
    expect(run([point(0), point(400)]).phase).toBe('ready')
    expect(run([heard(100)]).phase).toBe('ready')
    expect(run(pointedAndCalled).phase).toBe('looking')
  })
  test('ignores a finger that only flashes past', () => {
    expect(run([point(0), point(100, false), heard(200)]).phase).toBe('ready')
  })
  test('works in either order', () => expect(run([heard(0), point(500), point(900)]).phase).toBe('looking'))
  test('forgets a point or a call that is too old', () => {
    expect(run([point(0), point(400), point(500, false), heard(6000)]).phase).toBe('ready')
    expect(run([heard(0), point(5000), point(5400)]).phase).toBe('ready')
  })
  test('remembers what was pointed at', () => expect(run(pointedAndCalled).target).toEqual(at))
  test('stops when you say it is not safe', () => {
    const s = run([point(0), point(400), heard(900, 'contradiction')])
    expect(s.phase).toBe('stopped'); expect(s.reason).toBe('said')
  })
  test('stops when the camera sees it is not safe', () => {
    const s = run([...pointedAndCalled, { type: 'look', attempt: 1, verdict: 'no', seen: 'blue flame', t: 2000 }])
    expect(s.phase).toBe('stopped'); expect(s.reason).toBe('seen'); expect(s.seen).toBe('blue flame')
  })
  test('stamps and says the camera agreed', () => {
    const s = run([...pointedAndCalled, { type: 'look', attempt: 1, verdict: 'yes', seen: 'burners empty', t: 2000 }])
    expect(s.phase).toBe('stamped'); expect(s.agreed).toBe(true)
  })
  test('stamps your own check, without claiming agreement, when the camera is unsure or fails', () => {
    for (const verdict of ['unsure', 'failed'] as const) {
      const s = run([...pointedAndCalled, { type: 'look', attempt: 1, verdict, seen: '', t: 2000 }])
      expect(s.phase).toBe('stamped'); expect(s.agreed).toBe(false)
    }
  })
  test('you can overrule the camera, and the stamp says so', () => {
    const stopped = run([...pointedAndCalled, { type: 'look', attempt: 1, verdict: 'no', seen: 'flame', t: 2000 }])
    const s = step(stopped, { type: 'overrule' })
    expect(s.phase).toBe('stamped'); expect(s.agreed).toBe(false); expect(s.overruled).toBe(true)
  })
  test('there is nothing to overrule when you said yourself that it is not safe', () => {
    const stopped = run([point(0), point(400), heard(900, 'contradiction')])
    expect(step(stopped, { type: 'overrule' }).phase).toBe('stopped')
  })
  test('the camera can never stamp by itself', () => {
    expect(run([{ type: 'look', attempt: 1, verdict: 'yes', seen: '', t: 10 }]).phase).toBe('ready')
  })
  test('looking again starts clean and ignores the late answer from last time', () => {
    const stopped = run([...pointedAndCalled, { type: 'look', attempt: 1, verdict: 'no', seen: 'flame', t: 2000 }])
    const again = step(stopped, { type: 'again' })
    expect(again.phase).toBe('ready')
    const second = run([point(3000), point(3400), heard(3500)], again)
    expect(second.attempt).toBe(2)
    expect(step(second, { type: 'look', attempt: 1, verdict: 'yes', seen: '', t: 3600 }).phase).toBe('looking')
  })
})
