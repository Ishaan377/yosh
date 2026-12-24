/** One structured question to Adaption (docs.adaptionlabs.ai). If the first model is slow, a second one is asked as well, and the quicker answer is used. */
const ENDPOINT = 'https://api.prod.adaptionlabs.ai/api/v1/chat/completions'
/** On our 60 test photos neither of them called anything unsafe safe. The second is steadier, and says "unsure" a little more often. */
export const MODELS = ['qwen3.5-397b', 'gemma-4-31b-it'] as const

export interface Question {
  key: string
  name: string
  schema: object
  content: unknown
  maxTokens: number
  /** Milliseconds the first model gets to itself, and milliseconds before we give up altogether. */
  patience: number
  limit: number
}

export async function ask(q: Question, send: typeof fetch = fetch): Promise<string> {
  const over = new AbortController(), signal = AbortSignal.any([over.signal, AbortSignal.timeout(q.limit)])
  const one = async (model: string): Promise<string> => {
    const res = await send(ENDPOINT, {
      method: 'POST', signal,
      headers: { Authorization: `Bearer ${q.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, max_tokens: q.maxTokens, temperature: 0, reasoning_effort: 'none',
        response_format: { type: 'json_schema', json_schema: { name: q.name, strict: true, schema: q.schema } },
        messages: [{ role: 'user', content: q.content }],
      }),
    })
    if (!res.ok) throw new Error(res.status === 429 ? 'busy' : `status ${res.status}`)
    const text = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content
    if (!text) throw new Error('no answer')
    return text
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const first = one(MODELS[0])
    const early = await Promise.race([first.catch((e: Error) => e), new Promise<'slow'>((r) => { timer = setTimeout(() => r('slow'), q.patience) })])
    if (early instanceof Error) {
      if (early.message === 'busy') throw early // the limit is shared by every model, so asking again only makes it worse
      return await one(MODELS[1])
    }
    return early === 'slow' ? await Promise.any([first, one(MODELS[1])]) : early
  } finally { clearTimeout(timer); over.abort() }
}
