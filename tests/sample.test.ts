import { existsSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { clipFor } from '../src/core/sample.ts'
import { HOME_LINE } from '../src/core/stations.ts'

describe('the sample run', () => {
  test('starts with a burning stove, and shows it off after you look again', () => { expect(clipFor('stove', 0)).toBe('flames'); expect(clipFor('stove', 1)).toBe('stove'); expect(clipFor('stove', 5)).toBe('stove') })
  test('has a recording with sound for every stop on the line', () => {
    for (const s of HOME_LINE.stations) for (const tries of [0, 1]) for (const kind of ['mp4', 'mp3']) expect(existsSync(`public/sample/${clipFor(s.id, tries)}.${kind}`)).toBe(true)
  })
})
