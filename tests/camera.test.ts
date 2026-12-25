import { describe, expect, test } from 'vitest'
import { cameraProblem, withoutVoice } from '../src/core/camera.ts'

const failed = (name: string) => new DOMException('', name)

describe('when the camera does not start, it says what to do', () => {
  test('a browser inside another app often has no camera at all', () => expect(cameraProblem(new TypeError('undefined'), true, false)).toMatch(/Chrome or Safari/))
  test('permission was refused', () => expect(cameraProblem(failed('NotAllowedError'), true, true)).toMatch(/allow/i))
  test('no microphone: the camera alone is enough', () => expect(cameraProblem(failed('NotFoundError'), true, true)).toMatch(/tap instead/i))
  test('no camera at all: there is still something to do', () => expect(cameraProblem(failed('NotFoundError'), false, true)).toMatch(/sample/i))
  test('another app is using it', () => expect(cameraProblem(failed('NotReadableError'), true, true)).toMatch(/Close other apps/))
  test('a missing or busy microphone never stands in the way of the camera', () => { expect(withoutVoice(failed('NotFoundError'))).toBe(true); expect(withoutVoice(failed('NotReadableError'))).toBe(true); expect(withoutVoice(failed('NotAllowedError'))).toBe(false) })
})
