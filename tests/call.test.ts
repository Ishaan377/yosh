import { describe, expect, test } from 'vitest'
import { judgeCall } from '../src/core/call.ts'
import { STATIONS } from '../src/core/stations.ts'

const stove = STATIONS.stove, door = STATIONS.door, tap = STATIONS.tap

describe('judgeCall', () => {
  test('matches the call as written', () => expect(judgeCall('Stove off!', stove)).toBe('match'))
  test('matches a natural sentence and other names for the thing', () => expect(judgeCall('okay the gas is off', stove)).toBe('match'))
  test('forgives common speech-recognition slips', () => {
    expect(judgeCall('stove of', stove)).toBe('match')
    expect(judgeCall('Stoves off.', stove)).toBe('match')
    expect(judgeCall('door lock', door)).toBe('match')
  })
  test('hears a contradiction and does not wave it through', () => {
    expect(judgeCall('stove on', stove)).toBe('contradiction')
    expect(judgeCall('door is open', door)).toBe('contradiction')
    expect(judgeCall('the stove is not off', stove)).toBe('contradiction')
    expect(judgeCall("the tap isn't off", tap)).toBe('contradiction')
    expect(judgeCall('door unlocked', door)).toBe('contradiction')
  })
  test('needs the thing to be named', () => expect(judgeCall('off', stove)).toBe('none'))
  test('needs the state to be said', () => expect(judgeCall('stove', stove)).toBe('none'))
  test('ignores the wrong thing', () => expect(judgeCall('door locked', stove)).toBe('none'))
  test('ignores silence and noise', () => { expect(judgeCall('', stove)).toBe('none'); expect(judgeCall('[Music]', stove)).toBe('none') })
})
