import { describe, expect, test } from 'vitest'
import { fromThisSite, overLimit } from '../api/_limit.ts'

const ask = (headers: Record<string, string>) => new Request('https://yosh.example/api/look', { method: 'POST', headers })

describe('who may use the server', () => {
  test('our own pages', () => expect(fromThisSite(ask({ origin: 'https://yosh.example', host: 'yosh.example' }))).toBe(true))
  test('not a page on another site', () => { expect(fromThisSite(ask({ origin: 'https://evil.example', host: 'yosh.example' }))).toBe(false); expect(fromThisSite(ask({ origin: 'null', host: 'yosh.example' }))).toBe(false) })
  test('tools that send no origin are left to the rate limit', () => expect(fromThisSite(ask({}))).toBe(true))
})

describe('the rate limit', () => {
  test('lets 20 a minute through, then waits', () => {
    const t = 1_000_000, tries = Array.from({ length: 25 }, (_, i) => overLimit(t + i))
    expect(tries.filter((over) => !over)).toHaveLength(20); expect(overLimit(t + 61_000)).toBe(false)
  })
})
