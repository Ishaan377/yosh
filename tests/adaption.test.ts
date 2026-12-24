import { describe, expect, test } from 'vitest'
import { ask, MODELS } from '../api/_adaption.ts'

const question = { key: 'test-key', name: 'x', schema: { type: 'object' }, content: 'hi', maxTokens: 10, patience: 40, limit: 400 }
const says = (text: string) => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }))
const after = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Stands in for the network, which is the only part of this we don't own. */
const network = (...answers: (() => Promise<Response>)[]) => {
  const models: string[] = [], signals: AbortSignal[] = []
  return { models, signals, fetch: (async (_: unknown, init: RequestInit) => { models.push((JSON.parse(String(init.body)) as { model: string }).model); signals.push(init.signal!); return answers[models.length - 1]!() }) as typeof fetch }
}

describe('asking a model', () => {
  test('one good answer needs one call', async () => { const n = network(async () => says('ok')); expect(await ask(question, n.fetch)).toBe('ok'); await after(60); expect(n.models).toEqual([MODELS[0]]) })
  test('a second model steps in when the first is down', async () => { const n = network(async () => new Response('', { status: 500 }), async () => says('from the second')); expect(await ask(question, n.fetch)).toBe('from the second'); expect(n.models).toEqual([...MODELS]) })
  test('or when the first says nothing', async () => { const n = network(async () => says(''), async () => says('hello')); expect(await ask(question, n.fetch)).toBe('hello') })
  test('when both fail it says so instead of inventing an answer', async () => { const n = network(async () => { throw new Error('offline') }, async () => new Response('', { status: 503 })); await expect(ask(question, n.fetch)).rejects.toThrow() })
  test('when the shared limit is reached it does not ask again', async () => { const n = network(async () => new Response('', { status: 429 }), async () => says('x')); await expect(ask(question, n.fetch)).rejects.toThrow('busy'); expect(n.models).toHaveLength(1) })
})

describe('when the first model is slow', () => {
  test('the second is asked as well, and the quicker answer is used', async () => {
    const n = network(async () => { await after(300); return says('late') }, async () => says('quick')), began = Date.now()
    expect(await ask(question, n.fetch)).toBe('quick'); expect(Date.now() - began).toBeLessThan(200)
  })
  test('the one that lost is called off', async () => { const n = network(async () => { await after(300); return says('late') }, async () => says('quick')); await ask(question, n.fetch); expect(n.signals[0]!.aborted).toBe(true) })
  test('it can still win', async () => { const n = network(async () => { await after(80); return says('first') }, async () => { await after(300); return says('second') }); expect(await ask(question, n.fetch)).toBe('first') })
  test('a failing second does not spoil the first', async () => { const n = network(async () => { await after(120); return says('first') }, async () => new Response('', { status: 429 })); expect(await ask(question, n.fetch)).toBe('first') })
  test('if neither answers in time, it gives up', async () => {
    const never = (i: number) => () => new Promise<Response>((_, no) => n.signals[i]!.addEventListener('abort', () => no(new Error('stopped'))))
    const n = network(never(0), never(1)); await expect(ask({ ...question, limit: 120 }, n.fetch)).rejects.toThrow()
  })
})
