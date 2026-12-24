import { describe, expect, test } from 'vitest'
import { practiceStation } from '../src/core/practice.ts'

describe('practice: point at anything and say what it is', () => {
  test('takes the thing out of a natural sentence', () => {
    expect(practiceStation('Cup!')?.name).toBe('cup')
    expect(practiceStation('this is my water bottle')?.name).toBe('water bottle')
    expect(practiceStation("it's a phone, yosh")?.name).toBe('phone')
  })
  test('leaves out what state it is in, because this is only about the thing', () => { expect(practiceStation('Tap off!')?.name).toBe('tap'); expect(practiceStation('The door is closed')?.name).toBe('door'); expect(practiceStation('off')).toBeNull() })
  test('asks the camera about that very word', () => expect(practiceStation('Cup')?.claim).toBe('cup'))
  test('ignores noise and filler', () => { for (const t of ['', 'um', 'this is a', '[Music]', 'you']) expect(practiceStation(t)).toBeNull() })
  test('keeps it short, whatever someone says', () => expect(practiceStation('one two three four five six seven eight nine ten')!.name.split(' ').length).toBeLessThanOrEqual(4))
})
