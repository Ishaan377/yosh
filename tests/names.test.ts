import { describe, expect, test } from 'vitest'
import { compareWith, namesIn, settle } from '../src/core/names.ts'

describe('what the camera sees, in words someone might say', () => {
  test('finds the thing, not its colour or material', () => { expect(namesIn('a white ceramic cup')).toEqual(['cup', 'mug']); expect(namesIn('a closed wooden door')).toEqual(['door']) })
  test('the main word comes last in English, so it is tried first', () => expect(namesIn('a gas stove burner').slice(0, 2)).toEqual(['burner', 'stove']))
  test('people use other words than the AI does', () => { expect(namesIn('a black smartphone')).toContain('phone'); expect(namesIn('a chrome faucet')).toContain('tap'); expect(namesIn('silver laptop computer')).toContain('laptop') })
  test('a description without a thing gives nothing', () => { expect(namesIn('')).toEqual([]); expect(namesIn('something blurry and dark')).toEqual([]) })
  test('never more than a few, because every word takes time to check', () => expect(namesIn('phone cup shoe laptop bag glasses sofa television lamp book stove').length).toBeLessThanOrEqual(5))
})

describe('was it that word?', () => {
  // The recogniser wrote "Still." The camera sees a gas stove burner.
  const c = compareWith('a gas stove burner', 'Still.', 'still')!
  /** A made-up measurement: how well each word fits the sound. Every way of saying it scores the same. */
  const fits = (by: Record<string, number>) => c.phrases.map((_, i) => by[c.words[c.owner[i]!]!] ?? -25)
  test('the phrases contain the word on its own, in a short sentence, and in place of what was misheard', () => { const own = c.phrases.filter((_, i) => c.words[c.owner[i]!] === 'stove'); expect(own).toContain('Stove.'); expect(own).toContain('This is my stove.') })
  test('the misheard word is replaced inside a longer sentence', () => expect(compareWith('a cup', 'That is a very nice carpet.', 'nice carpet')!.phrases).toContain('That is a very cup.'))
  test('a word that fits well and clearly beats the others is taken', () => expect(settle(c, fits({ stove: -4 }), -2)).toBe('stove'))
  test('a word that fits badly is not', () => expect(settle(c, fits({ stove: -16 }), -2)).toBeNull())
  test('if an everyday word that is not in the picture fits better, the answer is no', () => { const other = c.words[c.seen]!; expect(settle(c, fits({ stove: -4, [other]: -3 }), -2)).toBeNull() })
  test('a close call is not enough', () => { const other = c.words[c.seen]!; expect(settle(c, fits({ stove: -4, [other]: -5 }), -2)).toBeNull() })
  test('two words for the thing in the picture do not compete with each other', () => {
    const cup = compareWith('a white cup', 'Cop.', 'cop')!, both = cup.phrases.map((_, i) => (cup.owner[i]! < cup.seen ? -3 : -25))
    expect(cup.words.slice(0, cup.seen)).toEqual(['cup', 'mug']); expect(settle(cup, both, -2)).toBe('cup')
  })
  test('everyday words from the same family as the thing are not used against it', () => expect(compareWith('a black smartphone', '', '')!.words.slice(compareWith('a black smartphone', '', '')!.seen)).not.toContain('phone'))
  test('without a thing in the picture there is nothing to compare', () => expect(compareWith('something blurry', 'Cup.', 'cup')).toBeNull())
})
