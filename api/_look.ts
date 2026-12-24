/** What the server accepts, and how it reads the model. Anything unclear is "unsure", never "yes". */
export type Kind = 'check' | 'name'
/** `check` asks whether something is safe. `name` asks whether the thing is what the person called it. */
export interface LookRequest { image: string; claim: string; kind: Kind }
export interface LookAnswer { verdict: 'yes' | 'no' | 'unsure'; seen: string }

const MAX_IMAGE = 700_000
/** Plain sentences and plain words only: no quotes, brackets or new lines that could smuggle in other instructions. */
const CLAIM: Record<Kind, RegExp> = { check: /^[A-Za-z0-9 ,.:'\-]{3,160}$/, name: /^[a-z ]{3,40}$/ }
const IMAGE = /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/

export function parseRequest(body: unknown): LookRequest | null {
  if (typeof body !== 'object' || body === null) return null
  const { image, claim, kind = 'check' } = body as Record<string, unknown>
  if (typeof image !== 'string' || image.length > MAX_IMAGE || !IMAGE.test(image)) return null
  if (kind !== 'check' && kind !== 'name') return null
  if (typeof claim !== 'string' || !CLAIM[kind].test(claim)) return null
  return { image, claim, kind }
}

/** Makes the description fit into "I see: …". A bare yes or no describes nothing, so it is dropped. */
function tidy(text: string): string {
  const plain = text.replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '').replace(/^(the|this) (image|photo|picture) shows /i, '')
  if (/^(yes|no|unsure)?$/i.test(plain)) return ''
  const start = /^[A-Z][a-z']*( |$)/.test(plain) ? plain[0]!.toLowerCase() + plain.slice(1) : plain
  return start.length <= 60 ? start : start.slice(0, 60).replace(/\s+\S*$/, '')
}

export function parseVerdict(text: string): LookAnswer {
  try {
    const { verdict, looks_like } = JSON.parse(text) as Record<string, unknown>
    if (verdict === 'yes' || verdict === 'no' || verdict === 'unsure') return { verdict, seen: typeof looks_like === 'string' ? tidy(looks_like) : '' }
  } catch { /* not JSON */ }
  return { verdict: 'unsure', seen: '' }
}

const CHECK = (claim: string) => `Someone is double-checking something before they leave. They are pointing at it and claim: "${claim}"
A yellow ring marks the spot they point at. Their hand may be in the picture; ignore it.
First fill in "looks_like": the thing at the ring and its state, in 3 to 8 plain words, such as "blue flames under a steel pan" or "closed green front door". Never write just yes or no there.
Then give your verdict on the claim. Judge what is visible at or near the ring. If the ring touches only a part of the thing, such as the base of a lamp, judge the whole thing. Answer "yes" only if you can clearly see the claim is true, "no" if you can see it is false, and "unsure" if you cannot tell or the thing is not in the picture.
A wrong "yes" could cause a fire or a break-in, so never guess yes.`

const NAME = (word: string) => `Someone is learning to point at things and say what they are. A ring marks the spot they point at. Their hand may be in the picture; ignore it.
Speech recognition heard them say "${word}". It often mishears short words, so the real word may be one that only sounds like it, such as "phone" for "fun".
First fill in "looks_like": name the thing at the ring in 1 to 4 plain words, such as "a blue water bottle". Then answer "yes" if that is what they said, if they used another word for the same thing (such as "faucet" for "tap"), or if what they said sounds like it. Answer "no" if it is clearly a different thing, and "unsure" if you cannot tell.`

export const PROMPT = (claim: string, kind: Kind) => (kind === 'name' ? NAME(claim) : CHECK(claim))
