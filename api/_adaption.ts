/** One structured question to a model on Adaption (docs.adaptionlabs.ai). If the first model is down, slow or silent, a second one is asked. */
const ENDPOINT = 'https://api.prod.adaptionlabs.ai/api/v1/chat/completions'
export const MODELS = ['qwen3.5-397b', 'gemma-4-31b-it'] as const

export interface Question {
  key: string
  name: string
  schema: object
  content: unknown
  maxTokens: number
  /** Milliseconds to wait for the first and the second model. */
  timeouts: readonly [number, number]
}

export async function ask(q: Question, send: typeof fetch = fetch): Promise<string> {
  let why = 'no answer'
  for (const [i, model] of MODELS.entries()) {
    try {
      const res = await send(ENDPOINT, {
        method: 'POST',
        signal: AbortSignal.timeout(q.timeouts[i]!),
        headers: { Authorization: `Bearer ${q.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model, max_tokens: q.maxTokens, temperature: 0, reasoning_effort: 'none',
          response_format: { type: 'json_schema', json_schema: { name: q.name, strict: true, schema: q.schema } },
          messages: [{ role: 'user', content: q.content }],
        }),
      })
      if (res.status === 429) { why = 'busy'; break } // the limit is shared by every model, so asking again only makes it worse
      if (!res.ok) { why = `status ${res.status}`; continue }
      const text = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content
      if (text) return text
    } catch (e) { why = e instanceof Error ? e.name : 'failed' }
  }
  throw new Error(why)
}
