import { ask } from './_adaption.ts'
import { fromThisSite, overLimit, reply } from './_limit.ts'
import { parseRequest, parseVerdict, PROMPT } from './_look.ts'

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['looks_like', 'verdict'],
  properties: { looks_like: { type: 'string', description: 'The thing at the ring and its state, in 3 to 8 plain words.' }, verdict: { type: 'string', enum: ['yes', 'no', 'unsure'] } },
}

/** Looks at one photo and answers yes, no or unsure. The photo is not stored. */
export async function POST(request: Request): Promise<Response> {
  const key = process.env.ADAPTION_API_KEY
  if (!key) return reply(503, { error: 'not configured' })
  if (!fromThisSite(request)) return reply(403, { error: 'not from here' })
  const look = parseRequest(await request.json().catch(() => null))
  if (!look) return reply(400, { error: 'bad request' })
  if (overLimit(Date.now())) return reply(429, { error: 'busy' })
  try {
    const content = [{ type: 'text', text: PROMPT(look.claim, look.kind) }, { type: 'image_url', image_url: { url: look.image } }]
    return reply(200, parseVerdict(await ask({ key, name: 'check', schema: SCHEMA, content, maxTokens: 160, patience: 1800, limit: 9500 })))
  } catch (e) {
    return reply(e instanceof Error && e.message === 'busy' ? 429 : 502, { error: 'no answer' })
  }
}
