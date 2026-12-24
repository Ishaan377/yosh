import { describe, expect, test } from 'vitest'
import { chooseCall, phrasesFor, scorePhrases } from '../src/core/fit.ts'
import { STATIONS } from '../src/core/stations.ts'

const { list, kinds } = phrasesFor(STATIONS.stove)
/** Every phrase fits badly except the ones named here. */
const fit = (good: Record<string, number>) => list.map((p) => good[p] ?? -60)

describe('choosing a call from how well the sound fits', () => {
  test('listens for the call, its dangerous opposite, and something unrelated', () => {
    expect(list).toContain('Stove off.'); expect(list).toContain('Stove on.')
    for (const k of ['safe', 'unsafe', 'other']) expect(kinds).toContain(k)
  })
  test('accepts a good fit even when free transcription got it wrong', () => expect(chooseCall(kinds, fit({ 'Stove off.': -9 }), -4)).toBe('match'))
  test('catches the opposite', () => expect(chooseCall(kinds, fit({ 'Stove on.': -6, 'Stove off.': -11 }), -4)).toBe('contradiction'))
  test('too close to call between off and on is not a match', () => expect(chooseCall(kinds, fit({ 'Stove off.': -6, 'Stove on.': -6.4 }), -4)).toBe('none'))
  test('ignores speech that fits nothing', () => expect(chooseCall(kinds, fit({ 'Stove off.': -30 }), -4)).toBe('none'))
  test('ignores another station', () => expect(chooseCall(kinds, fit({ 'Door locked.': -5, 'Stove off.': -12 }), -4)).toBe('none'))
  test('silence gives no numbers, and no match', () => expect(chooseCall(kinds, [], 0)).toBe('none'))
})

describe('scoring phrases from the speech model', () => {
  const flat = Math.log(1 / 4)
  test('an undecided model gives every word the same chance', () => {
    expect(scorePhrases(new Float32Array(8), 2, 4, [[0, 3]])[0]).toBeCloseTo(2 * flat, 5)
  })
  test('a confident model scores the phrase it expects near zero, and another far below', () => {
    const sure = new Float32Array(8); sure[1] = 30; sure[4 + 2] = 30
    const [right, wrong] = [scorePhrases(sure, 2, 4, [[1, 2]])[0]!, scorePhrases(sure, 2, 4, [[1, 3]])[0]!]
    expect(right).toBeCloseTo(0, 5); expect(wrong).toBeCloseTo(-30, 3)
  })
  test('phrases in one batch are scored separately, and padding after a short one is ignored', () => {
    const logits = new Float32Array(2 * 3 * 4)
    logits[1 * 12 + 2 * 4 + 0] = 50 // only in the padding of the second phrase
    const [long, short] = scorePhrases(logits, 3, 4, [[0, 1, 2], [3]])
    expect(long).toBeCloseTo(3 * flat, 5); expect(short).toBeCloseTo(flat, 5)
  })
})
