import { ask } from './_adaption.ts'
import { fromThisSite, overLimit, reply } from './_limit.ts'
import { LINE_PROMPT, parseLine, parseWish } from './_line.ts'

const text = { type: 'string' }
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['name', 'stops'],
  properties: {
    name: { type: 'string', description: 'A short name for the routine, 1 to 3 plain words.' },
    stops: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'call', 'opposite', 'claim', 'camera'], properties: { name: text, call: text, opposite: text, claim: text, camera: { type: 'string', enum: ['yes', 'partly', 'no'] } } } },
  },
}

/** Turns a worry in someone's own words into a short line of checks. */
export async function POST(request: Request): Promise<Response> {
  const key = process.env.ADAPTION_API_KEY
  if (!key) return reply(503, { error: 'not configured' })
  if (!fromThisSite(request)) return reply(403, { error: 'not from here' })
  const wish = parseWish(await request.json().catch(() => null))
  if (!wish) return reply(400, { error: 'bad request' })
  if (overLimit(Date.now())) return reply(429, { error: 'busy' })
  try {
    const line = parseLine(await ask({ key, name: 'line', schema: SCHEMA, content: LINE_PROMPT(wish), maxTokens: 900, patience: 5000, limit: 22_000 }))
    return line ? reply(200, line) : reply(502, { error: 'no answer' })
  } catch (e) {
    return reply(e instanceof Error && e.message === 'busy' ? 429 : 502, { error: 'no answer' })
  }
}
