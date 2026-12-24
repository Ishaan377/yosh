import { describe, expect, test } from 'vitest'
import { ask, MODELS } from '../api/_adaption.ts'

const question = { key: 'test-key', name: 'x', schema: { type: 'object' }, content: 'hi', maxTokens: 10, timeouts: [50, 50] as const }
const says = (text: string) => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }))
/** Stands in for the network, which is the only part of this we don't own. */
const network = (...answers: (() => Promise<Response>)[]) => { const models: string[] = []; return { models, fetch: (async (_: unknown, init: RequestInit) => { models.push((JSON.parse(String(init.body)) as { model: string }).model); return answers[models.length - 1]!() }) as typeof fetch } }

describe('asking a model', () => {
  test('one good answer needs one call', async () => { const n = network(async () => says('ok')); expect(await ask(question, n.fetch)).toBe('ok'); expect(n.models).toEqual([MODELS[0]]) })
  test('a second model steps in when the first is down', async () => { const n = network(async () => new Response('', { status: 500 }), async () => says('from the second')); expect(await ask(question, n.fetch)).toBe('from the second'); expect(n.models).toEqual([...MODELS]) })
  test('or when the first says nothing', async () => { const n = network(async () => says(''), async () => says('hello')); expect(await ask(question, n.fetch)).toBe('hello') })
  test('when both fail it says so instead of inventing an answer', async () => { const n = network(async () => { throw new Error('offline') }, async () => new Response('', { status: 503 })); await expect(ask(question, n.fetch)).rejects.toThrow() })
  test('when the shared limit is reached it does not ask again', async () => { const n = network(async () => new Response('', { status: 429 }), async () => says('x')); await expect(ask(question, n.fetch)).rejects.toThrow('busy'); expect(n.models).toHaveLength(1) })
})
